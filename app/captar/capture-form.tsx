'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

export function CaptureForm() {
  const submitting = useRef(false)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'invalid' | 'failed'>('idle')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const signature = window.location.hash.slice(1)
    if (!signature) { setStatus('invalid'); return }
    const fields = new FormData(event.currentTarget)
    submitting.current = true
    setStatus('saving')
    try {
      const response = await fetch('/api/captar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(fields), signature }),
        signal: AbortSignal.timeout(12000),
      })
      setStatus(response.ok ? 'saved' : response.status === 400 ? 'invalid' : 'failed')
    } catch {
      setStatus('failed')
    } finally {
      submitting.current = false
    }
  }

  if (status === 'saved') return <p role="status" className="rounded-xl bg-accent p-4">Pedido recebido. O Grupo MF pode responder pelo e-mail informado.</p>

  return <form onSubmit={submit} className="space-y-4">
    <fieldset className="grid gap-4 text-sm [&_label]:grid [&_label]:gap-1 [&_input]:min-h-11 [&_input]:rounded-lg [&_input]:border [&_input]:px-3 [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:p-3" disabled={status === 'saving'}>
      <label>Nome<input name="name" required maxLength={60} autoComplete="name" /></label>
      <label>Imobiliária<input name="company" required maxLength={55} autoComplete="organization" /></label>
      <label>E-mail<input name="email" type="email" required maxLength={120} autoComplete="email" /></label>
      <label>O que você quer avaliar? <textarea name="message" rows={3} maxLength={280} placeholder="Opcional" /></label>
      <div hidden><label>Website<input name="website" autoComplete="off" tabIndex={-1} /></label></div>
      <p className="text-xs text-muted-foreground">O Grupo MF usa os dados informados para responder ao seu pedido.</p>
      <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground">
        {status === 'saving' ? 'Enviando…' : 'Pedir demonstração'}
      </button>
    </fieldset>
    {status === 'invalid' && <p role="alert" className="text-sm text-destructive">Confira os campos e abra o link completo recebido do Grupo MF.</p>}
    {status === 'failed' && <p role="alert" className="text-sm text-destructive">Não foi possível registrar o pedido. Tente novamente em instantes.</p>}
  </form>
}
