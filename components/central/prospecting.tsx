'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { GOAL_DEADLINE, todayInSaoPaulo } from '@/lib/meta-w'
import type { CentralLead, CentralProject } from '@/lib/central/types'
import { LeadFields, stageLabel } from './lead-fields'

type Project = Pick<CentralProject, 'id' | 'name' | 'archivedDevelopment'>
type Draft = { id: string; projectId: string; previous?: CentralLead }

export function Prospecting({ projects, leads, initialProject }: { projects: Project[]; leads: CentralLead[]; initialProject?: string }) {
  const router = useRouter()
  const [projectId, selectProject] = useState(projects.find(p => p.id === initialProject)?.id ?? '')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [message, setMessage] = useState('')
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const today = todayInSaoPaulo()
  const contacts = leads.filter(l => !projectId || l.projectId === projectId)
    .sort((a,b) => Number(a.stage === 'closed') - Number(b.stage === 'closed') || a.nextContact.localeCompare(b.nextContact))
  const available = projects.filter(p => !p.archivedDevelopment)
  const due = contacts.filter(l => l.stage !== 'closed' && l.nextContact <= today).length
  const visibleProjects = projects.filter(p => !p.archivedDevelopment || leads.some(l => l.projectId === p.id))
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || saving.current) return
    const fields = new FormData(event.currentTarget)
    const lead = { ...Object.fromEntries(fields), id: draft.id, projectId: draft.previous?.projectId ?? fields.get('projectId'),
      stage: fields.get('stage') ?? draft.previous?.stage }
    saving.current = true
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/central', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'saveLead', lead, previous: draft.previous }), signal: AbortSignal.timeout(20000) })
      if (response.redirected || response.status === 401) throw new Error('Entre novamente no portal para salvar.')
      const data = await response.json()
      if (!response.ok) {
        if (response.status === 409) router.refresh()
        throw new Error(data.error || 'Não foi possível salvar o contato.')
      }
      setDraft(null)
      setMessage('Acompanhamento salvo.')
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel('mf-central-refresh')
        channel.postMessage('refresh')
        channel.close()
      }
      if (projectId && projectId !== lead.projectId) selectProject(String(lead.projectId))
      router.refresh()
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Não foi possível salvar o contato.') }
    finally { saving.current = false; setBusy(false) }
  }
  return <section id="prospeccao" className="space-y-4 rounded-xl border bg-card p-5 shadow-card">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Prospecção por projeto</h2>
      <p className="text-sm text-muted-foreground">{due} {due === 1 ? 'retorno' : 'retornos'} até hoje</p></div>
      <label className="grid gap-1 text-sm">Filtrar por projeto<select value={projectId} disabled={Boolean(draft)} onChange={e => selectProject(e.target.value)} className="rounded-md border bg-background p-2">
        <option value="">Todos os projetos</option>{visibleProjects.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label></div>
    {!draft && available.length > 0 && <button className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" onClick={() => {
      setMessage(''); setDraft({ id: crypto.randomUUID(), projectId: available.find(p => p.id === projectId)?.id ?? available[0].id })
    }}>Adicionar contato</button>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {draft && <form key={draft.id} onSubmit={save}><fieldset disabled={busy} className="grid max-w-xl gap-3 rounded-lg border p-4 text-sm [&_label]:grid [&_label]:gap-1 [&_input]:rounded-md [&_input]:border [&_input]:p-2 [&_select]:rounded-md [&_select]:border [&_select]:p-2 [&_textarea]:rounded-md [&_textarea]:border [&_textarea]:p-2">
      <legend className="px-1 font-semibold">{draft.previous ? 'Editar contato' : 'Novo contato'}</legend>
      <label>Projeto<select name="projectId" defaultValue={draft.projectId} disabled={Boolean(draft.previous)}>
        {(draft.previous ? projects.filter(p => p.id === draft.projectId) : available).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <LeadFields previous={draft.previous} today={today} />
      <div className="flex gap-4"><button className="rounded-md bg-primary px-3 py-2 text-primary-foreground">{busy ? 'Salvando…' : 'Salvar contato'}</button>
        <button type="button" onClick={() => setDraft(null)}>Cancelar</button></div></fieldset></form>}
    {contacts.length ? <ul className="divide-y">{contacts.map(l => <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div><strong>{l.contact}</strong><p className="text-sm">{l.nextAction}</p><p className="text-xs text-muted-foreground">
        {projects.find(p => p.id === l.projectId)?.name} · {stageLabel[l.stage]} · {l.nextContact.split('-').reverse().join('/')}</p></div>
      <div className="flex flex-wrap gap-4 text-sm underline">
        {l.goalStatus === 'none' && today <= GOAL_DEADLINE && ['agreed', 'proposal'].includes(l.stage) &&
          <a href={'/central?projeto=' + l.projectId + '#contato-' + l.id}>Preparar previsão para a meta</a>}
        <button disabled={Boolean(draft)} onClick={() => {setMessage(''); setDraft({ id: l.id, projectId: l.projectId, previous: l })}}>Editar contato</button>
      </div>
    </li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum contato comercial registrado nesta seleção.</p>}
  </section>
}
