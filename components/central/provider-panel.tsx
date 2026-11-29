'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, KeyRound } from 'lucide-react'
import type { DraftProject, ProviderId, ProviderStatus } from '@/lib/central/providers'
import s from './central.module.css'
import t from './team.module.css'

const api = '/api/central/providers'
type ActiveProvider = Extract<ProviderId, 'anthropic' | 'openai'>
const names = { anthropic: 'Anthropic · Claude', openai: 'OpenAI · Codex' }
const issuers = { anthropic: 'da Anthropic', openai: 'da OpenAI' }
const keyUrls = { anthropic: 'https://platform.claude.com/settings/keys', openai: 'https://platform.openai.com/api-keys' }
const sources = { vault: 'Chave do cofre', env: 'Chave do ambiente', gateway: 'Vercel AI Gateway', none: 'Aguardando chave' }
type ActiveStatus = ProviderStatus & { id: ActiveProvider }
type Reply = { providers?: ProviderStatus[]; draft?: string; error?: string; message?: string }

function supported(providers: ProviderStatus[]) {
  return providers.filter((provider): provider is ActiveStatus => provider.id === 'anthropic' || provider.id === 'openai')
}

async function readReply(response: Response): Promise<Reply> {
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new Error(result?.error ?? 'Falha na comunicação com a central.')
  return result
}

export function ProviderPanel({ project, initiallyOpen = false }: { project: DraftProject; initiallyOpen?: boolean }) {
  const [providers, setProviders] = useState<ActiveStatus[] | null>(null)
  const [selected, setSelected] = useState<ActiveProvider>('anthropic')
  const [editing, setEditing] = useState<ActiveProvider | null>(null)
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<{ project: string; provider: string; text: string } | null>(null)
  const keyInput = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const fields = { name: project.name, offer: project.offer, buyer: project.buyer, nextAction: project.nextAction }
  const projectRef = JSON.stringify(fields)
  const current = providers?.find(p => p.id === selected)

  useEffect(() => {
    const controller = new AbortController()
    fetch(api, { cache: 'no-store', signal: controller.signal }).then(readReply).then(result => {
      if (!controller.signal.aborted && result.providers) setProviders(supported(result.providers))
    }).catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [reload])

  async function action(body: Record<string, unknown>, success: string) {
    if (pending.current) return
    pending.current = true
    setBusy(true); setError(''); setFeedback('')
    try {
      const response = await fetch(api, { method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const result = await readReply(response)
      if (result.providers) {
        setProviders(supported(result.providers))
        setEditing(null)
        if (body.action === 'save' || body.action === 'remove') window.dispatchEvent(new Event('central-provider-updated'))
      }
      if (typeof result.draft === 'string') setDraft({ project: projectRef, provider: String(body.model), text: result.draft })
      setFeedback(result.message || success)
    } catch (err) { setError(err instanceof Error ? err.message : 'A ação não foi concluída.') }
    finally { pending.current = false; setBusy(false) }
  }

  function saveKey(event: FormEvent, provider: ActiveProvider) {
    event.preventDefault()
    if (!keyInput.current) return
    const key = keyInput.current.value.trim()
    keyInput.current.value = ''
    void action({ action: 'save', provider, key }, 'Chave salva no cofre.')
  }
  return <details id="cofre-central" open={initiallyOpen || undefined} className={`${s.shell} ${t.vault}`}>
    <summary>Cofre de credenciais e rascunho individual</summary>
    <div className={s.stack}>
    <p className={s.sub}>Crie uma chave no site do provedor, cole-a no campo correspondente e selecione “Salvar no cofre”.</p>
    {!providers && !error && <p className={s.muted} role="status">Consultando configurações…</p>}
    {providers && <div>
      {providers.map(provider => <div className={s.record} key={provider.id}>
        <div className={s.recordInfo}><h3>{names[provider.id]}</h3>
          <p>{sources[provider.source]} · {provider.model}</p>
          {editing === provider.id && <form className={s.form} onSubmit={event => saveKey(event, provider.id)}>
            <fieldset disabled={busy}><label>Chave de API {issuers[provider.id]}<input type="password" ref={keyInput} autoComplete="off"
              autoCapitalize="off" spellCheck={false} minLength={16} maxLength={2048} required autoFocus /></label>
              <div className={s.actions}><button className={s.primary} type="submit">Salvar no cofre</button>
                <button className={s.plainBtn} type="button" onClick={() => setEditing(null)}>Cancelar</button></div>
            </fieldset></form>}
        </div>
        <div className={s.actions}>
          <a className={s.plainBtn} href={keyUrls[provider.id]} target="_blank" rel="noreferrer">Gerar chave {issuers[provider.id]} <ArrowUpRight size={14} aria-hidden /></a>
          {provider.configured && <button type="button" className={s.secondary} disabled={busy} aria-label={`Verificar conexão ${issuers[provider.id]}`}
            onClick={() => void action({ action: 'verify', provider: provider.id }, 'Verificação concluída.')}>Verificar conexão</button>}
          <button className={s.secondary} type="button" disabled={busy}
          onClick={() => { setEditing(editing === provider.id ? null : provider.id); setError(''); setFeedback('') }}>
          <KeyRound size={14} />{provider.source === 'vault' ? 'Substituir chave' : 'Cadastrar chave'} {issuers[provider.id]}</button>
          {provider.source === 'vault' && <button className={s.plainBtn} type="button" disabled={busy} onClick={() => {
            if (window.confirm(`Remover a chave de ${names[provider.id]} do cofre do portal?`)) void action({ action: 'remove', provider: provider.id }, 'Chave removida do cofre.')
          }}>Remover</button>}</div>
      </div>)}
      <p className={s.muted}>“Verificar conexão” consulta os modelos disponíveis. Se a chave tiver acesso restrito, confira no provedor as permissões de leitura de modelos e de geração do projeto.</p>
    </div>}
    {current && <div className={s.stack}>
      <div className={s.actions}><label className={s.selectLabel}>Provedor do rascunho
        <select value={selected} disabled={busy} onChange={e => setSelected(e.target.value as ActiveProvider)}>
          {providers?.map(p => <option key={p.id} value={p.id}>{names[p.id]}</option>)}</select></label>
        <button type="button" className={s.primary} disabled={busy || !current.configured} onClick={() => {
          void action({ action: 'draft', provider: current.id, source: current.source, model: current.model,
            project: fields, approveUsage: true, requestId: crypto.randomUUID() }, 'Rascunho recebido para revisão.')
        }}>{busy ? 'Aguarde…' : 'Gerar rascunho com créditos'}</button></div>
      <p className={s.muted}>Ao gerar, a frente, a oferta, o comprador e a próxima ação seguem para {names[selected]}. A chamada pode consumir créditos e limita a saída a 1.500 tokens.</p>
    </div>}
    {feedback && <p className={s.message} role="status">{feedback}</p>}
    {error && <div className={s.actions}><p className={s.error} role="alert">{error}</p>
      <button className={s.secondary} type="button" disabled={busy} onClick={() => { setError(''); setReload(n => n + 1) }}>Atualizar provedores</button></div>}
    {draft?.project === projectRef && <div><h3>Rascunho para revisão</h3><p className={s.muted}>{project.name} · {draft.provider}</p><div className={s.draft}>{draft.text}</div></div>}
    </div>
  </details>
}
