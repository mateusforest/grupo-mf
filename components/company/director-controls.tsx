'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function DirectorControls({enabled,canRun}: {enabled:boolean;canRun:boolean}) {
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const router = useRouter()
  async function act(action:string) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/diretor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,allowUsage:['enable','run'].includes(action)})})
      const data = await res.json()
      setMessage(data.message)
    } catch {setMessage('A resposta não chegou. Confira o histórico antes de repetir.')}
    finally {setBusy(false);router.refresh()}
  }
  return <div className="space-y-3"><div className="flex flex-wrap gap-3">
    <button type="button" className="rounded-md border bg-background px-3 py-2" disabled={busy} onClick={()=>act('check')}>Verificar conexões</button>
    {canRun && <><button className="rounded-md bg-primary px-3 py-2 text-primary-foreground" disabled={busy} onClick={()=>act('run')}>Gerar parecer de hoje</button>
      <button className="rounded-md border px-3 py-2" disabled={busy} onClick={()=>act(enabled?'disable':'enable')}>{enabled?'Pausar análise diária':'Ativar análise diária'}</button></>}
    </div><p role="status" className="text-sm">{busy?'Consultando…':message}</p></div>
}
