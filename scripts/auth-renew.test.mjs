import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { renewSession, REFRESH_MAX_AGE } from '../lib/auth/renew.mjs'

const require = createRequire(import.meta.url)
const ts = require('typescript')

const session = { access_token: 'novo-acesso', refresh_token: 'nova-renovacao', expires_in: 3600, user: { id: 'u1' } }
const auth = reply => ({ calls: [], async refreshSession(input) { this.calls.push(input); if (reply instanceof Error) throw reply; return reply } })

test('a refresh token turns into a new session', async () => {
  const a = auth({ data: { session, user: session.user }, error: null })
  const out = await renewSession(a, 'antigo')
  assert.deepEqual(a.calls, [{ refresh_token: 'antigo' }])
  assert.equal(out.status, 'renewed')
  assert.equal(out.accessToken, 'novo-acesso')
  assert.equal(out.refreshToken, 'nova-renovacao')
  assert.equal(out.expiresIn, 3600)
  assert.equal(out.user.id, 'u1')
})

test('a revoked token ends the session, an outage does not', async () => {
  assert.equal((await renewSession(auth({ data: {}, error: { status: 400 } }), 'x')).status, 'expired')
  assert.equal((await renewSession(auth({ data: {}, error: { status: 401 } }), 'x')).status, 'expired')
  assert.equal((await renewSession(auth({ data: {}, error: { status: 503 } }), 'x')).status, 'unavailable')
  assert.equal((await renewSession(auth({ data: {}, error: { name: 'AuthRetryableFetchError' } }), 'x')).status, 'unavailable')
  assert.equal((await renewSession(auth(new Error('offline')), 'x')).status, 'unavailable')
  assert.equal((await renewSession(auth({ data: { session: null }, error: null }), 'x')).status, 'expired')
})

test('no token means no call to Supabase', async () => {
  for (const token of [undefined, null, '', 'x'.repeat(5000)]) {
    const a = auth({ data: { session }, error: null })
    assert.equal((await renewSession(a, token)).status, 'expired')
    assert.equal(a.calls.length, 0)
  }
  assert.equal(REFRESH_MAX_AGE, 60 * 60 * 24 * 30)
})

// O mesmo arquivo que vai ao ar, com Supabase e cookies falsos.
function sessionFixture({ user = null, getUserError = null, refresh, readOnly = false, access = 'acesso', renewal = 'renovacao' }) {
  const jar = new Map(Object.entries({ 'mf-access-token': access, 'mf-refresh-token': renewal }).filter(([, v]) => v))
  const writes = [], refreshCalls = []
  const store = {
    get: name => jar.has(name) ? { value: jar.get(name) } : undefined,
    set: (name, value, options) => { if (readOnly) throw Error('Cookies can only be modified in a Server Action or Route Handler'); writes.push([name, value, options?.maxAge]); jar.set(name, value) },
  }
  const deps = {
    'next/headers': { cookies: async () => store },
    '@/lib/auth/cookies': { MF_AUTH_ACCESS_COOKIE: 'mf-access-token', MF_AUTH_REFRESH_COOKIE: 'mf-refresh-token', getAuthCookieOptions: maxAge => ({ maxAge }) },
    '@/lib/auth/renew.mjs': { REFRESH_MAX_AGE, renewSession },
    '@/lib/supabase/config': { isSupabaseConfigured: () => true },
    '@/lib/supabase/server': { createSupabaseServerClient: () => ({ auth: {
      getUser: async () => ({ data: { user }, error: getUserError }),
      refreshSession: async input => { refreshCalls.push(input); if (refresh instanceof Error) throw refresh; return refresh },
    } }) },
  }
  const source = readFileSync(new URL('../lib/auth/session.ts', import.meta.url), 'utf8').replace("import 'server-only'", '')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const mod = {}
  new Function('require', 'exports', js)(id => { assert.ok(Object.hasOwn(deps, id), id); return deps[id] }, mod)
  return { get: mod.getAuthenticatedUser, writes, refreshCalls, jar }
}

const renewed = { data: { session, user: session.user }, error: null }

test('a valid access token is used as is', async () => {
  const f = sessionFixture({ user: { id: 'u1' }, refresh: renewed })
  assert.equal((await f.get()).id, 'u1')
  assert.equal(f.refreshCalls.length, 0)
  assert.equal(f.writes.length, 0)
})

test('after the hour, an API call renews the session and saves the new cookies', async () => {
  for (const access of ['', 'vencido']) {
    const f = sessionFixture({ access, getUserError: { status: 401 }, refresh: renewed })
    assert.equal((await f.get()).id, 'u1')
    assert.deepEqual(f.refreshCalls, [{ refresh_token: 'renovacao' }])
    assert.equal(f.jar.get('mf-access-token'), 'novo-acesso')
    assert.equal(f.jar.get('mf-refresh-token'), 'nova-renovacao')
    assert.ok(f.writes.some(([n, v, age]) => n === 'mf-access-token' && v === 'novo-acesso' && age === 3600))
    assert.ok(f.writes.some(([n, v, age]) => n === 'mf-refresh-token' && v === 'nova-renovacao' && age === REFRESH_MAX_AGE))
  }
})

test('where cookies cannot be written, the refresh token is not spent', async () => {
  const f = sessionFixture({ access: '', readOnly: true, refresh: renewed })
  assert.equal(await f.get(), null)
  assert.equal(f.refreshCalls.length, 0)
})

test('a revoked refresh token logs out; an outage keeps the cookies and reports it', async () => {
  const gone = sessionFixture({ access: '', refresh: { data: {}, error: { status: 400 } } })
  assert.equal(await gone.get(), null)
  assert.equal(gone.jar.get('mf-refresh-token'), '')
  const down = sessionFixture({ access: '', refresh: new Error('offline') })
  await assert.rejects(down.get({ throwOnUnavailable: true }))
  assert.equal(down.jar.get('mf-refresh-token'), 'renovacao')
  const quiet = sessionFixture({ access: '', refresh: new Error('offline') })
  assert.equal(await quiet.get(), null)
  const none = sessionFixture({ access: '', renewal: '', refresh: renewed })
  assert.equal(await none.get(), null)
  assert.equal(none.refreshCalls.length, 0)
})

test('the middleware renews pages too, and never wipes cookies on an outage', () => {
  const mw = readFileSync(new URL('../middleware.ts', import.meta.url), 'utf8')
  assert.match(mw, /renewSession\(supabase\.auth, refreshToken\)/)
  assert.match(mw, /renewed\?\.status === 'unavailable'/)
  assert.match(mw, /response\.cookies\.set\(MF_AUTH_REFRESH_COOKIE, renewed\.refreshToken/)
})
