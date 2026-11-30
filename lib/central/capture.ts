import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { requireEnvValue } from '@/lib/env'
import { changePersonalGoal } from '@/lib/meta-w-server'
import { GOAL_DEADLINE, todayInSaoPaulo } from '@/lib/meta-w'
import type { LeadData } from './types'

const project = 'eme-select'
const nextAction = 'Responder ao pedido de demonstração e confirmar a necessidade da imobiliária.'
const capacity = 60

function digest(purpose: string, ownerId: string, value: string) {
  return createHmac('sha256', requireEnvValue('MF_GOAL_STORAGE_KEY'))
    .update(JSON.stringify(['mf-capture/v1', purpose, project, ownerId, value])).digest()
}

export function emeselectCaptureLink(ownerId: string) {
  if (!canUseCommercialCenter(ownerId) || todayInSaoPaulo() > GOAL_DEADLINE) return null
  const signature = digest('invite', ownerId, GOAL_DEADLINE).toString('base64url')
  return '/captar#' + signature
}

function captureOwner(signature: unknown) {
  if (typeof signature !== 'string' || !/^[a-zA-Z0-9_-]{43}$/.test(signature)) return null
  const supplied = Buffer.from(signature, 'base64url')
  const ids = [process.env.MF_CENTRAL_HUB_ID, process.env.MF_COMPANY_OWNER_ID]
  return ids.find(id => id && canUseCommercialCenter(id) &&
    timingSafeEqual(supplied, digest('invite', id, GOAL_DEADLINE))) ?? null
}

export async function captureEmeSelect(input: unknown): Promise<'saved' | 'invalid' | 'unavailable'> {
  if (!input || typeof input !== 'object' || todayInSaoPaulo() > GOAL_DEADLINE) return 'invalid'
  const { signature, name, company, email, message, website } = input as Record<string, unknown>
  const ownerId = captureOwner(signature)
  if (!ownerId || website !== '' || typeof name !== 'string' || !name.trim() || name.trim().length > 60 ||
    typeof company !== 'string' || !company.trim() || company.trim().length > 55 ||
    typeof email !== 'string' || email.trim().length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof message !== 'string' || message.trim().length > 280) return 'invalid'

  const address = email.trim().toLowerCase()
  // The same address and owner resolve to one lead, including concurrent submissions.
  const bytes = digest('contact', ownerId, address).subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  const id = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
  const lead: LeadData = {
    id, projectId: project, contact: name.trim() + ' · ' + company.trim(),
    stage: 'inbound', nextContact: todayInSaoPaulo(), nextAction,
    notes: ['Origem: formulário de demonstração EME Select', 'E-mail: ' + address, message.trim()].filter(Boolean).join('\n'),
  }

  let full = false
  const state = await changePersonalGoal(ownerId, current => {
    full = false
    const leads = current.commercialLeads ?? []
    if (leads.some(item => item.id === id) || current.retiredIds?.includes(id)) return current
    full = leads.filter(item => item.projectId === project && item.notes.startsWith('Origem: formulário de demonstração EME Select')).length >= capacity
    return full ? current : { ...current, commercialLeads: [...leads, lead] }
  })
  return state && !full ? 'saved' : 'unavailable'
}
