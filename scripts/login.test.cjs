const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

function loginFixture() {
  let result
  const attempts = [], saved = [], dispatches = []
  const deps = {
    '@/lib/company/eme-login-operation': { dispatchEmeAfterLogin: async user => { dispatches.push(user); return null } },
    'next/headers': { cookies: async () => ({ set: (...args) => saved.push(args) }) },
    '@/lib/api-response': { apiError: (code, message, status) => Response.json({ code, message }, { status }), apiSuccess: data => Response.json(data) },
    '@/lib/auth/cookies': { getAuthCookieOptions: () => ({ httpOnly: true }), MF_AUTH_ACCESS_COOKIE: 'access', MF_AUTH_REFRESH_COOKIE: 'refresh' },
    '@/lib/supabase/config': { getSupabasePublicConfig: () => ({}) },
    '@/lib/supabase/server': { createSupabaseServerClient: () => ({ auth: { signInWithPassword: async payload => {
      attempts.push(payload)
      if (result instanceof Error) throw result
      return result
    } } }) },
  }
  const source = fs.readFileSync(path.join(__dirname, '../app/api/auth/login/route.ts'), 'utf8')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const route = {}
  new Function('require', 'exports', js)(id => { assert.ok(Object.hasOwn(deps, id)); return deps[id] }, route)
  return { attempts, saved, dispatches, call(response, input) {
    result = response
    return route.POST(new Request('https://portal.example/api/auth/login', { method: 'POST', body: JSON.stringify(input) }))
  } }
}

test('login preserves the password chosen during recovery and normalizes the email only', async () => {
  const f = loginFixture()
  const original = { email: ' TEST@example.org ', password: ' senha de teste ' }
  const reply = await f.call({ data: { user: { id: 'user', email: 'test@example.org' },
    session: { expires_in: 3600, access_token: 'sample', refresh_token: 'sample' } } }, original)
  assert.equal(reply.status, 200)
  assert.deepEqual(f.attempts, [{ email: 'test@example.org', password: original.password }])
  assert.equal(f.saved.length, 2)
  assert.deepEqual(f.dispatches, [{ id: 'user', email: 'test@example.org' }])
})
test('login distinguishes bad credentials, temporary rate limits, unavailability and malformed submissions', async () => {
  const f = loginFixture()
  const input = { email: 'name@example.org', password: 'sample' }
  for (const [response, expected] of [
    [{ data: {}, error: { status: 400, code: 'invalid_credentials' } }, 401],
    [{ data: {}, error: { status: 429 } }, 429], [{ data: {}, error: { status: 503 } }, 503],
    [new Error('offline'), 503],
  ]) assert.equal((await f.call(response, input)).status, expected)
  for (const malformed of [null, { email: true, password: 42 }]) assert.equal((await f.call(null, malformed)).status, 400)
  assert.equal(f.saved.length, 0)
  assert.equal(f.dispatches.length, 0)
})
