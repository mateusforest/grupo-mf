'use client'

import { ArrowLeft, ArrowUpRight, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { AccessFrame } from './access-frame'
import styles from './login.module.css'

class RecoveryError extends Error {
  constructor(readonly code: string, message: string) { super(message) }
}

async function postRecovery(path: string, body: Record<string, string>) {
  const response = await fetch(path, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const payload = await response.json().catch(() => null)
  if (response.ok && payload?.ok) return
  const fallback = response.status === 429
    ? 'Aguarde alguns minutos antes de tentar novamente.'
    : 'A recuperação de senha está indisponível no momento. Tente novamente.'
  throw new RecoveryError(payload?.error?.code || 'UNAVAILABLE', payload?.error?.message || fallback)
}

function errorMessage(error: unknown) {
  return error instanceof RecoveryError ? error.message : 'Não foi possível conectar. Confira sua conexão e tente novamente.'
}

function LoginLink() {
  return <p className={styles.recoveryFooter}><a className={styles.inlineLink} href="/login"><ArrowLeft size={14} aria-hidden /> Voltar ao login</a></p>
}

function SubmitButton({ loading, label, pending }: { loading: boolean; label: string; pending: string }) {
  return <button type="submit" className={'mf-button ' + styles.submit} disabled={loading}>
    <span>{loading ? pending : label}</span>
    {loading ? <LoaderCircle className={styles.spinner} size={18} aria-hidden /> : <ArrowUpRight size={18} aria-hidden />}
  </button>
}

export function RequestRecoveryForm({ accountEmail }: { accountEmail?: string } = {}) {
  const router = useRouter()
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const originalLink = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    pending.current = true
    setLoading(true)
    setError('')
    try {
      await postRecovery('/api/auth/forgot-password', { email })
      setSent(true)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  async function useOriginalLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || !originalLink.current) return
    const link = originalLink.current.value.trim()
    if (!link) { setError('Cole o endereço original do botão do e-mail.'); return }
    originalLink.current.value = ''
    pending.current = true
    setLoading(true)
    setError('')
    try {
      await postRecovery('/api/auth/recovery/link', { link })
      router.replace('/redefinir-senha')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof RecoveryError && cause.code === 'INVALID_RECOVERY_LINK'
        ? 'Endereço inválido. Copie o endereço original do botão de um novo e-mail de recuperação.'
        : errorMessage(cause))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return <AccessFrame titleId="recovery-title">
    <p className="mf-eyebrow">Acesso à conta</p>
    <h2 id="recovery-title">{sent ? 'Confira seu e-mail.' : 'Recupere sua senha.'}</h2>
    {sent ? <div role="status">
      <p className={styles.success}>Se o e-mail estiver cadastrado, você receberá um link para definir uma nova senha.</p>
      <p className={styles.hint}>Abra o link neste mesmo navegador. Confira também a pasta de spam.</p>
    </div> : <>
      <p className={styles.hint}>Informe o e-mail cadastrado no portal. Abra o link recebido neste mesmo navegador para definir sua nova senha.</p>
      <form className={styles.form} method="post" onSubmit={submit} aria-busy={loading}>
        <div className={styles.field}><label htmlFor="recovery-email">E-mail cadastrado</label>
          <input type="email" id="recovery-email" name="email" defaultValue={accountEmail} autoComplete="email" autoCapitalize="none" inputMode="email" spellCheck={false} maxLength={254} readOnly={loading} required />
          {accountEmail && <small>Endereço da sua sessão atual no portal.</small>}</div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <SubmitButton loading={loading} label="Enviar link de recuperação" pending="Solicitando link…" />
      </form>
    </>}
    {sent && <>
      <details className={styles.linkHelp}>
        <summary>O link não voltou ao portal?</summary>
        <p className={styles.hint}>Solicite um novo e-mail. No e-mail novo, copie o endereço original do botão de recuperação antes de abri-lo e cole aqui, neste navegador.</p>
        <form onSubmit={useOriginalLink} method="post" autoComplete="off" className={styles.form} aria-busy={loading}>
          <div className={styles.field}><label htmlFor="original-link">Endereço original do botão</label>
            <input type="password" id="original-link" ref={originalLink} inputMode="url" autoComplete="off" autoCapitalize="none"
              autoCorrect="off" spellCheck={false} data-1p-ignore data-lpignore="true" required readOnly={loading} /></div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <SubmitButton loading={loading} label="Continuar com este link" pending="Conferindo link…" />
        </form>
      </details>
      <p className={styles.recoveryFooter}><button className={styles.inlineLink} type="button" disabled={loading} onClick={() => { setSent(false); setError('') }}>Solicitar outro link</button></p>
    </>}
    <LoginLink />
  </AccessFrame>
}

export function ResetPasswordForm({ invalidLink = false }: { invalidLink?: boolean }) {
  const router = useRouter()
  const [invalid, setInvalid] = useState(invalidLink)
  const [rejectedMessage, setRejectedMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [different, setDifferent] = useState(false)
  const pending = useRef(false)
  const confirmation = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const form = event.currentTarget
    const values = new FormData(form)
    const password = String(values.get('password') ?? '')
    setDifferent(false)
    if (password.length < 8 || password.length > 128) {
      setError('Use uma senha de 8 a 128 caracteres.')
      return
    }
    if (password !== values.get('confirmation')) {
      setDifferent(true)
      setError('As senhas são diferentes. Digite a mesma senha nos dois campos.')
      confirmation.current?.focus()
      return
    }
    pending.current = true
    setLoading(true)
    setError('')
    try {
      await postRecovery('/api/auth/reset-password', { password })
      form.reset()
      router.replace('/login?status=senha-alterada&redirectTo=%2Fcentral')
      router.refresh()
    } catch (cause) {
      if (cause instanceof RecoveryError && (cause.code === 'RECOVERY_INVALID' || cause.code === 'RECOVERY_PASSWORD_REJECTED')) {
        form.reset()
        if (cause.code === 'RECOVERY_PASSWORD_REJECTED') setRejectedMessage(cause.message)
        setInvalid(true)
      } else setError(errorMessage(cause))
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return <AccessFrame titleId="reset-title">
    <p className="mf-eyebrow">Acesso à conta</p>
    <h2 id="reset-title">{rejectedMessage ? 'Solicite um novo link.' : invalid ? 'Link indisponível.' : 'Defina sua nova senha.'}</h2>
    {invalid ? <div role="status">
      <p className={styles.hint}>{rejectedMessage || 'O link é inválido, já foi usado ou expirou. Solicite um novo link e abra-o no mesmo navegador em que fez o pedido.'}</p>
      <div className={styles.form}><a className={'mf-button ' + styles.submit} href="/recuperar-senha"><span>Solicitar novo link</span><ArrowUpRight size={18} aria-hidden /></a></div>
    </div> : <>
      <p className={styles.hint} id="password-guidance">Use de 8 a 128 caracteres. Depois de salvar, entre com a nova senha para abrir a Central.</p>
      <form className={styles.form} method="post" onSubmit={submit} aria-busy={loading}>
        <div className={styles.field}><label htmlFor="new-password">Nova senha</label><div className={styles.password}>
          <input id="new-password" name="password" type={visible ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password" aria-describedby="password-guidance" readOnly={loading} />
          <button type="button" className={styles.reveal} aria-pressed={visible} aria-controls="new-password confirm-password" aria-label={visible ? 'Ocultar senhas' : 'Mostrar senhas'} onClick={() => setVisible(value => !value)}>
            {visible ? <EyeOff size={19} strokeWidth={1.5} aria-hidden /> : <Eye size={19} strokeWidth={1.5} aria-hidden />}
          </button></div></div>
        <div className={styles.field}><label htmlFor="confirm-password">Confirme a nova senha</label>
          <input ref={confirmation} id="confirm-password" name="confirmation" type={visible ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete="new-password"
            aria-invalid={different || undefined} aria-describedby={different ? 'reset-error' : undefined} readOnly={loading} onChange={() => { if (different) { setDifferent(false); setError('') } }} /></div>
        {error && <p id="reset-error" className={styles.error} role="alert">{error}</p>}
        {error && !different && <a className={styles.inlineLink} href="/recuperar-senha">Solicitar outro link</a>}
        <SubmitButton loading={loading} label="Salvar nova senha" pending="Salvando senha…" />
      </form>
    </>}
    <LoginLink />
  </AccessFrame>
}
