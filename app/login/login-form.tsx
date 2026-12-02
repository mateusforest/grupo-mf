'use client'

import { AccessFrame } from './access-frame'
import { useRouter } from 'next/navigation'
import { type FormEvent, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  LoaderCircle,
} from 'lucide-react'
import styles from './login.module.css'
import { ProductShortcuts, SystemPicker } from './system-picker'
import { selectedSystem } from './systems'

function loginDestination(value: string | undefined) {
  try {
    const destination = new URL(value || '/', window.location.origin)
    return destination.origin === window.location.origin
      ? destination.pathname + destination.search + destination.hash
      : '/'
  } catch {
    return '/'
  }
}

export function LoginForm({ redirectTo, passwordUpdated = false }: { redirectTo?: string; passwordUpdated?: boolean }) {
  const router = useRouter()
  const submitting = useRef(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const system = selectedSystem(redirectTo)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.ok) {
        setError(
          payload?.error?.message ?? 'Não foi possível entrar. Tente novamente.'
        )
        return
      }
      const destination = redirectTo === '/faro' ? redirectTo : payload.data?.operationDestination ?? redirectTo
      router.replace(loginDestination(destination))
      router.refresh()
    } catch {
      setError(
        'Não foi possível conectar. Confira sua conexão e tente novamente.'
      )
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  return (
    <AccessFrame titleId="login-title">
          <p className="mf-eyebrow">Seu espaço de trabalho</p>
          <SystemPicker selected={system.id} />
          <h2 id="login-title">{system.title}</h2>
          {passwordUpdated ? <p role="status" className={styles.success}>Senha atualizada. Entre com a nova senha para abrir a Central.</p> : <p className={styles.hint}>Use seu e-mail e senha para continuar.</p>}
          <form
            method="post"
            onSubmit={handleSubmit}
            className={styles.form}
            aria-busy={loading}
            aria-describedby={error ? 'login-error' : undefined}
          >
            <div className={styles.field}>
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Seu e-mail"
                required
                readOnly={loading}
              />
            </div>
            <div className={styles.field}>
              <div className={styles.fieldHeading}>
                <label htmlFor="password">Senha</label>
                <a className={styles.inlineLink} href="/recuperar-senha">Esqueci minha senha</a>
              </div>
              <div className={styles.password}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Sua senha"
                  required
                  readOnly={loading}
                />
                <button
                  type="button"
                  className={styles.reveal}
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={showPassword}
                  aria-controls="password"
                >
                  {showPassword ? (
                    <EyeOff size={19} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye size={19} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            {error && (
              <p id="login-error" className={styles.error} role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className={'mf-button ' + styles.submit}
              disabled={loading}
            >
              <span>{loading ? 'Entrando…' : system.submitLabel}</span>
              {loading ? (
                <LoaderCircle
                  className={styles.spinner}
                  size={18}
                  aria-hidden="true"
                />
              ) : (
                <ArrowUpRight size={18} aria-hidden="true" />
              )}
            </button>
          </form>
          <p className={styles.accessNote}>
            Acesso exclusivo a pessoas autorizadas pelo Grupo MF.
          </p>
          <ProductShortcuts />
    </AccessFrame>
  )
}
