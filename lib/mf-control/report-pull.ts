// Busca o relatório agregado que cada produto expõe em /api/grupo-mf/relatorio.
// Sem dependências do Next nem do Supabase, para ser testado direto pelo Node.

export type PulledReport = {
  status: 'collected' | 'unconfigured' | 'unauthorized' | 'unavailable' | 'invalid'
  report: unknown | null
  message: string
}

// A chave de cada produto fica em MF_REPORT_KEY_<SLUG>, por exemplo MF_REPORT_KEY_TRAVELPRO.
export function reportKeyName(slug: string) {
  return 'MF_REPORT_KEY_' + slug.toUpperCase().replace(/[^A-Z0-9]+/g, '_')
}

export async function pullOperationalReport<T>(
  url: string,
  key: string | undefined,
  parse: (value: unknown) => T | null,
  request: typeof fetch = fetch,
): Promise<PulledReport & { report: T | null }> {
  if (!key || key.length < 32) {
    return { status: 'unconfigured', report: null, message: 'Chave do relatório não configurada no Grupo MF.' }
  }
  let response: Response
  try {
    // Só endereços fixos revisados chegam aqui; redirecionamentos são recusados para a chave não vazar.
    response = await request(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
      headers: { authorization: 'Bearer ' + key, accept: 'application/json', 'user-agent': 'GrupoMF-Relatorio/1.0' },
    })
  } catch {
    return { status: 'unavailable', report: null, message: 'O produto não respondeu ao pedido de relatório.' }
  }
  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel()
    return { status: 'unauthorized', report: null, message: 'O produto recusou a chave do relatório.' }
  }
  if (!response.ok) {
    await response.body?.cancel()
    return { status: 'unavailable', report: null, message: 'O relatório respondeu HTTP ' + response.status + '.' }
  }
  const text = await response.text()
  if (text.length > 12_000) return { status: 'invalid', report: null, message: 'O relatório veio grande demais.' }
  let body: unknown = null
  try {
    body = JSON.parse(text)
  } catch {
    /* Resposta que não é JSON. */
  }
  const report = parse(body)
  return report
    ? { status: 'collected', report, message: 'Relatório recebido.' }
    : { status: 'invalid', report: null, message: 'O relatório não segue o formato versão 1.' }
}
