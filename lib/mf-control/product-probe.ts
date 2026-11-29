export function healthService(slug: string) {
  return ['atenda','eme-select','editormf','central-de-trading'].includes(slug) ? 'api' : 'website'
}

export async function probeProduct(slug: string, website: string) {
  const endpoint = slug === 'atenda' ? 'https://atendadot.com/api/supabase-status' :
    slug === 'eme-select' ? 'https://www.emeselect.com/api/public/properties' : website
  const response = await fetch(endpoint, {cache:'no-store', redirect:'follow', signal:AbortSignal.timeout(12000), headers:{'user-agent':'GrupoMF-Monitor/1.0'}})
  if (new URL(response.url).hostname === 'vercel.com' || [401,403].includes(response.status)) {
    await response.body?.cancel()
    return {status:'unstable', message:'Acesso protegido. A operação interna aguarda verificação.'}
  }
  if (!response.ok) {
    await response.body?.cancel()
    return {status:'offline', message:'Resposta HTTP ' + response.status}
  }
  if (slug === 'atenda') {
    const data = await response.json()
    const ok = data.connected === true && data.auth?.status === 'available' && data.storage?.status === 'available'
    return {status:ok ? 'online' : 'unstable', message:ok ? 'API confirmou autenticação e armazenamento disponíveis.' : 'A API não confirmou os dois serviços.'}
  }
  if (slug === 'eme-select') {
    const data = await response.json()
    const ok = Array.isArray(data.properties)
    return {status:ok ? 'online' : 'unstable', message:ok ? 'Catálogo público respondeu com ' + data.properties.length + ' imóveis.' : 'A resposta da API não contém o catálogo.'}
  }
  await response.body?.cancel()
  return {status:'online', message:'Página pública: HTTP ' + response.status + '. Banco, login e pagamentos não foram testados.'}
}
