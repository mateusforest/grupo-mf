'use client'

import { useActionState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { changePassword } from './change-password'

export function PasswordForm() {
  const [message, submit, pending] = useActionState(changePassword, '')
  return <form action={submit} className="max-w-md space-y-4 rounded-xl border p-5">
    <h3 className="font-semibold">Alterar senha</h3>
    <label className="block">Senha atual<Input type="password" name="current" autoComplete="current-password" required /></label>
    <label className="block">Nova senha<Input type="password" name="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
    <label className="block">Confirme a nova senha<Input type="password" name="confirmation" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
    <Button type="submit" disabled={pending}>{pending ? 'Salvando…' : 'Salvar nova senha'}</Button>
    <p role="status">{message}</p>
  </form>
}
