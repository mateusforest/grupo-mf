const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const path = require('node:path')
const { readFileSync } = require('node:fs')
const { test } = require('node:test')
const ts = require('typescript')

const project = 'https://auth-fixture.example'
const portal = 'https://www.groupmf.com.br'
const anonKey = 'public-fixture'
const names = load('lib/auth/cookies.ts')
const password = '  Uma senha de teste  '
const recovery = '/api/auth/recovery'

function load(file, mocks = {}) {
  const source = readFileSync(path.join(__dirname, '..', file), 'utf8')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const result = {}
  new Function('require', 'exports', js)(id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), result)
  return result
}

function header(body, origin = portal) {
  return new Request(portal + recovery, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

function fixture(t) {
  const jar = new Map()
  const calls = []
  const state = { authCode: randomUUID(), hash: 'pkce_' + 'f'.repeat(56), method: 'recovery', writes: [], recoverStatus: 200 }
  const bytes = obj => Buffer.from(JSON.stringify(obj)).toString('base64url')
  const user = { id: randomUUID(), aud: 'authenticated', email: 'conta@example.test', user_metadata: {}, app_metadata: {}, identities: [] }
  function session() {
    const iat = Math.floor(Date.now() / 1000)
    const token = bytes({ alg: 'HS256', typ: 'JWT' }) + '.' + bytes({ sub: user.id, amr: [{ method: state.method, timestamp: iat }], exp: iat + 3600 }) + '.c2ln'
    state.issued = token
    return Response.json({ access_token: token, token_type: 'bearer', refresh_token: 'fixture-refresh', expires_in: 3600, user })
  }
  const failure = (code, status) => Response.json({ code, message: 'fixture' }, { status, headers: { 'X-Supabase-Api-Version': '2024-01-01' } })
  t.mock.method(global, 'fetch', async (input, options) => {
    const url = new URL(input)
    assert.equal(url.origin, project, 'O transporte só aceita o projeto sintético configurado')
    assert.equal(options.redirect, 'error')
    assert.equal(options.cache, 'no-store')
    const headers = new Headers(options.headers)
    assert.equal(headers.get('apikey'), anonKey)
    const body = options.body ? JSON.parse(options.body) : {}
    calls.push(url.pathname)
    switch (url.pathname) {
      case '/auth/v1/recover':
        assert.equal(url.searchParams.get('redirect_to'), portal + recovery + '/callback')
        assert.equal(headers.get('authorization'), 'Bearer ' + anonKey)
        assert.equal(body.code_challenge_method, 's256')
        state.challenge = body.code_challenge
        state.email = body.email
        return Response.json({}, { status: state.recoverStatus })
      case '/auth/v1/token':
        assert.equal(url.searchParams.get('grant_type'), 'pkce')
        assert.equal(headers.get('authorization'), 'Bearer ' + anonKey)
        if (state.spent || body.auth_code !== state.authCode || createHash('sha256').update(body.code_verifier).digest('base64url') !== state.challenge) {
          return failure('flow_state_not_found', 400)
        }
        state.spent = true
        return session()
      case '/auth/v1/verify':
        assert.equal(headers.get('authorization'), 'Bearer ' + anonKey)
        assert.deepEqual(Object.keys(body).filter(k => k !== 'gotrue_meta_security').sort(), ['token_hash', 'type'])
        if (state.spent || body.type !== 'recovery' || body.token_hash !== state.hash) return failure('otp_expired', 403)
        state.spent = true
        return session()
      case '/auth/v1/user':
        assert.equal(options.method, 'PUT')
        assert.equal(headers.get('authorization'), 'Bearer ' + state.issued)
        if (state.weak) return failure('weak_password', 422)
        state.writes.push(body.password)
        return Response.json(user)
      case '/auth/v1/logout':
        assert.equal(headers.get('authorization'), 'Bearer ' + state.issued)
        assert.equal(url.searchParams.get('scope'), 'local')
        return new Response(null, { status: 204 })
      default: throw new Error('Chamada inesperada')
    }
  })
  const recoveryModule = load('lib/auth/recovery.ts', {
    'server-only': {},
    'next/headers': { cookies: async () => ({
      get: key => jar.get(key),
      set: (key, value, options) => {
        assert.equal(options.httpOnly, true)
        assert.equal(options.sameSite, 'lax')
        assert.equal(options.path, '/')
        if (options.maxAge === 0) jar.delete(key)
        else jar.set(key, { value, options })
      },
    }) },
    '@/lib/auth/internal': load('lib/auth/internal.ts', { 'server-only': {} }),
    '@/lib/api-response': load('lib/api-response.ts'),
    '@/lib/auth/cookies': names,
    '@/lib/supabase/config': { getSupabasePublicConfig: () => ({ url: project, anonKey }) },
  })
  return { jar, calls, state, ...recoveryModule,
    requestEmail: () => recoveryModule.forgotPassword(header({ email: '  Conta@example.test ' })),
    callback: () => recoveryModule.recoveryCallback(new Request(portal + recovery + '/callback?code=' + state.authCode)),
    reset: (value = password) => recoveryModule.resetPassword(header({ password: value })),
    paste: (link = project + '/auth/v1/verify?type=recovery&token=' + state.hash) => recoveryModule.receiveRecoveryLink(header({ link })),
  }
}

async function check(response, status, code) {
  assert.equal(response.status, status)
  assert.match(response.headers.get('cache-control'), /private, no-store/)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  if (code) assert.equal((await response.json()).error.code, code)
}

test('default email flow uses the actual Supabase SDK, exact password and a one-use server exchange', async t => {
  const f = fixture(t)
  await check(await f.requestEmail(), 200)
  assert.equal(f.state.email, 'conta@example.test')
  const oldVerifier = f.jar.get(names.MF_RECOVERY_VERIFIER_COOKIE)
  assert.notEqual(oldVerifier.value, f.state.challenge)
  const back = await f.callback()
  assert.equal(back.headers.get('location'), portal + '/redefinir-senha')
  await check(back, 303)
  assert.equal(await f.hasPendingPasswordRecovery(), true)
  const oldCode = f.jar.get(names.MF_RECOVERY_CODE_COOKIE)
  await check(await f.reset('123'), 400, 'WEAK_PASSWORD')
  assert.deepEqual(f.calls, ['/auth/v1/recover'])
  f.jar.set(names.MF_AUTH_ACCESS_COOKIE, { value: 'fixture-other-account-session' })
  f.jar.set(names.MF_AUTH_REFRESH_COOKIE, { value: 'fixture-other-account-refresh' })
  await check(await f.reset(), 200)
  assert.deepEqual(f.state.writes, [password])
  assert.deepEqual(f.calls.slice(-3), ['/auth/v1/token', '/auth/v1/user', '/auth/v1/logout'])
  assert.equal(f.jar.size, 0)
  f.jar.set(names.MF_RECOVERY_VERIFIER_COOKIE, oldVerifier)
  f.jar.set(names.MF_RECOVERY_CODE_COOKIE, oldCode)
  await check(await f.reset(), 401, 'RECOVERY_INVALID')
  assert.equal(f.state.writes.length, 1)
})

test('PKCE rejects a missing browser verifier, a non-recovery grant and an ordinary portal session', async t => {
  const f = fixture(t)
  f.jar.set(names.MF_AUTH_ACCESS_COOKIE, { value: 'fixture-access-token' })
  const back = await f.callback()
  assert.equal(back.headers.get('location'), portal + '/redefinir-senha?erro=link')
  await check(await f.reset(), 401, 'RECOVERY_INVALID')
  assert.equal(f.calls.length, 0)
  await f.requestEmail()
  await f.callback()
  f.state.method = 'password'
  await check(await f.reset(), 401, 'RECOVERY_INVALID')
  assert.deepEqual(f.state.writes, [])
})

test('original email URL is verified at the fixed endpoint, independent of redirect allowlist', async t => {
  const f = fixture(t)
  f.state.method = 'otp'
  await check(await f.paste(), 200)
  assert.equal(f.calls.length, 0)
  assert.equal(await f.hasPendingPasswordRecovery(), true)
  await check(await f.reset(), 200)
  assert.deepEqual(f.calls, ['/auth/v1/verify', '/auth/v1/user', '/auth/v1/logout'])
  await f.paste()
  await check(await f.reset(), 401, 'RECOVERY_INVALID')
})

test('pasted links restrict project, scheme, action, path, userinfo and number of tokens', async t => {
  const f = fixture(t)
  const base = project + '/auth/v1/verify?token=' + f.state.hash
  for (const link of [
    base.replace('https:', 'http:') + '&type=recovery',
    base.replace('auth-fixture.example', 'different.example') + '&type=recovery',
    base.replace('https://', 'https://user@') + '&type=recovery',
    base.replace('/verify?', '/other?') + '&type=recovery',
    base + '&type=magiclink', base + '&type=recovery&type=recovery', base + '&type=recovery&token=' + f.state.hash,
  ]) await check(await f.paste(link), 400, 'INVALID_RECOVERY_LINK')
  assert.equal(await f.hasPendingPasswordRecovery(), false)
  assert.equal(f.calls.length, 0)
})

test('same-origin guard and neutral signup/SMTP/rate-limit responses', async t => {
  const f = fixture(t)
  const diagnostics = t.mock.method(console, 'warn', () => {})
  for (const fn of [f.forgotPassword, f.receiveRecoveryLink, f.resetPassword]) {
    await check(await fn(header({ email: 'email@example.test', password }, 'https://other.example')), 403, 'FORBIDDEN')
  }
  assert.equal(f.calls.length, 0)
  await check(await f.forgotPassword(header({ email: 'email-invalido' })), 400, 'INVALID_EMAIL')
  let previous
  for (const status of [200, 404, 429, 500]) {
    f.state.recoverStatus = status
    const response = await f.requestEmail()
    await check(response, 200)
    assert.deepEqual(await response.json(), { ok: true, data: {} })
    if (previous) assert.equal(previous, f.jar.get(names.MF_RECOVERY_VERIFIER_COOKIE).value)
    previous = f.jar.get(names.MF_RECOVERY_VERIFIER_COOKIE).value
  }
  f.state.recoverStatus = 503
  await check(await f.requestEmail(), 503, 'AUTH_UNAVAILABLE')
  assert.deepEqual(diagnostics.mock.calls.map(call => call.arguments), [404, 429, 500, 503].map(status => [
    'auth.recovery.request', { category: 'provider', status },
  ]))
})

test('a provider password rejection after verification consumes the proof and asks for a new email', async t => {
  const f = fixture(t)
  await f.paste()
  f.state.weak = true
  const response = await f.reset()
  await check(response, 400)
  const result = await response.json()
  assert.equal(result.error.code, 'RECOVERY_PASSWORD_REJECTED')
  assert.match(result.error.message, /novo e-mail/)
  assert.equal(await f.hasPendingPasswordRecovery(), false)
  assert.deepEqual(f.state.writes, [])
})
