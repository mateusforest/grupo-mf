import 'server-only'
import { healthService, probeProduct } from './product-probe'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import {
  INTEGRATED_PROJECTS,
  parseOperationalReport,
  type OperationalReport,
} from './integrations-config'
import { pullOperationalReport, reportKeyName } from './report-pull'

export async function collectProjectHealth(slugs?: readonly string[]) {
  const selected = INTEGRATED_PROJECTS.filter(p => !slugs || slugs.includes(p.slug))
  const db = createSupabaseAdminClient()
  const { data: products, error } = await db
    .from('mf_products')
    .select('id,slug')
    .in(
      'slug',
      selected.map((p) => p.slug),
    )
  if (error) throw error
  const results = []
  // Small batches keep the collector below serverless connection limits.
  for (let start = 0; start < selected.length; start += 4) {
    results.push(
      ...(await Promise.all(
        selected.slice(start, start + 4).map(async (project) => {
          const product = products?.find((p) => p.slug === project.slug)
          if (!product) return { slug: project.slug, status: 'missing' }
          if (!project.url) return { slug: project.slug, status: 'unpublished' }
          const began = Date.now()
          let status = 'offline',
            message = 'Não foi possível obter uma resposta em até 12 segundos.'
          try {
            // Only the reviewed fixed URLs above are fetched; never a user-supplied URL.
            const check = await probeProduct(project.slug, project.url)
            status = check.status
            message = check.message
          } catch {
            /* Failure is recorded, never converted to a successful measurement. */
          }
          const { error: writeError } = await db
            .from('mf_system_health')
            .insert({
              product_id: product.id,
              service: healthService(project.slug),
              status,
              latency_ms: Date.now() - began,
              message,
              checked_at: new Date().toISOString(),
            })
          if (writeError) throw writeError
          if (!('report' in project)) return { slug: project.slug, status }
          // Relatório agregado do próprio produto, guardado onde Financeiro e Métricas já leem.
          const pulled = await pullOperationalReport(
            project.report,
            process.env[reportKeyName(project.slug)],
            parseOperationalReport,
          )
          if (pulled.report) {
            const { error: reportError } = await db.from('mf_product_payloads').insert({
              product_id: product.id,
              status: 'telemetry',
              payload: pulled.report,
              processed_at: new Date().toISOString(),
            })
            if (reportError) throw reportError
          }
          return { slug: project.slug, status, report: pulled.status, reportMessage: pulled.message }
        }),
      )),
    )
  }
  return results
}

export async function getProjectIntegrations(slugs?: string[]) {
  const sources = INTEGRATED_PROJECTS.filter(p => !slugs || slugs.includes(p.slug))
  if (!sources.length) return []
  const db = createSupabaseAdminClient()
  const { data: products, error } = await db
    .from('mf_products')
    .select('id,slug')
    .in(
      'slug',
      sources.map((p) => p.slug),
    )
  if (error) throw error
  return Promise.all(
    sources.map(async (project) => {
      const product = products?.find((p) => p.slug === project.slug)
      if (!product) return { ...project, id: null, health: null, report: null }
      // Per-product limits avoid starving quieter projects as telemetry grows.
      const [health, report] = await Promise.all([
        db
          .from('mf_system_health')
          .select('status,latency_ms,message,checked_at')
          .eq('product_id', product.id)
          .eq('service', healthService(project.slug))
          .order('checked_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        db
          .from('mf_product_payloads')
          .select('payload,received_at')
          .eq('product_id', product.id)
          .eq('status', 'telemetry')
          .order('received_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])
      if (health.error) throw health.error
      if (report.error) throw report.error
      return {
        ...project,
        id: product.id,
        health: health.data,
        report: report.data
          ? {
              ...(report.data.payload as OperationalReport),
              receivedAt: report.data.received_at,
            }
          : null,
      }
    }),
  )
}

export type ProjectIntegration = Awaited<
  ReturnType<typeof getProjectIntegrations>
>[number]
