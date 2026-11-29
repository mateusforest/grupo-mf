const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')

function load(name, dependencies, fetch) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'lib', 'central', name + '.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const output = {}
  new Function('require', 'exports', 'fetch', outputText)(id => {
    assert.ok(Object.hasOwn(dependencies, id), 'Dependência inesperada: ' + id)
    return dependencies[id]
  }, output, fetch)
  return output
}

function fixture() {
  const owner = 'test-owner'
  const ownerAuth = { canUseTeamApi: id => id === owner, isCompanyOwnerId: id => id === owner }
  const env = { ANTHROPIC_API_KEY: randomBytes(24).toString('hex'), OPENAI_API_KEY: randomBytes(24).toString('hex'),
    MF_GOAL_STORAGE_KEY: randomBytes(32).toString('hex') }
  const files = new Map()
  const store = {
    list: async dir => ({ data: [...files.keys()].map(x => ({ name: x.slice(dir.length + 1) })) }),
    upload: async (file, bytes) => { files.set(file, new Blob([bytes])); return {} },
    download: async file => ({ data: files.get(file) }),
  }
  const requests = []
  const network = { status: 200, invalid: false }
  async function fetch(url, options) {
    requests.push({ url, ...options })
    const body = options.body ? JSON.parse(options.body) : undefined
    assert.equal(options.redirect, 'error')
    assert.equal(options.cache, 'no-store')
    assert.ok(options.signal instanceof AbortSignal)
    if (network.status !== 200) return new Response('raw backend error', { status: network.status })
    if (network.invalid) return new Response('not json')
    if (options.method === 'GET') return Response.json({ id: url.split('/').pop() })
    assert.ok(!Object.hasOwn(body, 'tools'))
    return url.includes('anthropic.com')
      ? Response.json({ content: [{ type: 'text', text: 'Primeira entrega.' }] })
      : Response.json({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Revisão final.' }] }] })
  }
  const providers = load('providers', {
    'server-only': {}, 'node:crypto': require('node:crypto'),
    '@/lib/env': { getEnvValue: k => env[k], requireEnvValue: k => { assert.ok(env[k]); return env[k] } },
    '@/lib/company/owner': ownerAuth,
    '@/lib/supabase/admin': { createSupabaseAdminClient: () => ({ storage: { from: () => store } }) },
  }, fetch)
  const runtime = load('team-runtime', { 'server-only': {}, '@/lib/company/owner': ownerAuth, '@/lib/central/providers': providers }, fetch)
  const gateway = 'unrelated-test-gateway'
  const run = (actor, extra) => runtime.runTeamStep({ ownerId: owner, gateway, actor, instruction: 'Preparar roteiro.', context: 'Projeto fictício.', ...extra })
  return { owner, env, requests, network, runtime, providers, gateway, run }
}

test('rodada usa Messages e Responses diretamente, com modelo, credencial e limite de saída do provedor', async () => {
  const f = fixture()
  const availability = await f.runtime.teamAvailability(f.owner, f.gateway)
  assert.deepEqual(availability.map(a => [a.actor, a.configured]), [['claude', true], ['codex', true]])
  assert.equal(f.requests.length, 0)

  const first = await f.run('claude')
  const last = await f.run('codex', { protocol: 'api', context: first.text })
  assert.equal(first.text, 'Primeira entrega.')
  assert.equal(last.text, 'Revisão final.')
  assert.equal(f.requests.length, 2)
  const [claude, codex] = f.requests
  assert.equal(claude.url, 'https://api.anthropic.com/v1/messages')
  assert.equal(claude.headers.get('x-api-key'), f.env.ANTHROPIC_API_KEY)
  assert.equal(claude.headers.get('anthropic-version'), '2023-06-01')
  assert.equal(JSON.parse(claude.body).model, 'claude-sonnet-5-5')
  assert.equal(JSON.parse(claude.body).max_tokens, 1500)
  assert.match(first.route, /Anthropic Messages/)
  assert.equal(codex.url, 'https://api.openai.com/v1/responses')
  assert.equal(codex.headers.get('authorization'), 'Bearer ' + f.env.OPENAI_API_KEY)
  assert.equal(JSON.parse(codex.body).model, 'gpt-6.2-sol')
  assert.equal(JSON.parse(codex.body).max_output_tokens, 1500)
  assert.equal(JSON.parse(codex.body).store, false)
  assert.match(codex.body, /Primeira entrega/)
  assert.match(last.route, /OpenAI Responses/)
})

test('OIDC e chave do gateway não substituem chave direta; o cofre tem precedência sobre o ambiente', async () => {
  const f = fixture()
  delete f.env.OPENAI_API_KEY
  assert.equal((await f.runtime.teamAvailability(f.owner, f.gateway)).find(x => x.actor === 'codex').configured, false)
  await assert.rejects(f.run('codex'), e => e.status === 409)
  const vaultKey = randomBytes(24).toString('hex')
  await f.providers.writeProviderKey(f.owner, 'openai', vaultKey)
  f.env.OPENAI_API_KEY = randomBytes(24).toString('hex')
  await f.run('codex')
  assert.equal(f.requests[0].headers.get('authorization'), 'Bearer ' + vaultKey)
  f.network.status = 429
  await assert.rejects(f.run('codex'), e => e.status === 502 && !e.message.includes('raw backend error'))
  assert.equal(f.requests.length, 2)
})

test('rodadas antigas só permitem leitura e a execução nova só aceita os dois agentes e o titular', async () => {
  const f = fixture()
  assert.deepEqual(await f.runtime.teamAvailability(f.owner, f.gateway, 'legacy'), [])
  await assert.rejects(f.run('claude', { protocol: 'legacy' }), e => e.status === 409)
  await assert.rejects(f.run('grok'), e => e.status === 400)
  await assert.rejects(f.run('codex', { ownerId: 'other' }), e => e.status === 403)
  await assert.rejects(f.run('codex', { context: 'a'.repeat(45001) }), e => e.status === 400)
  assert.equal(f.requests.length, 0)
})

test('verificação usa apenas GET de catálogo e preserva a diferença entre visualizar um modelo e gerar texto', async () => {
  const f = fixture()
  const candidate = randomBytes(24).toString('hex')
  const visible = await f.providers.verifyDirectProvider(f.owner, 'anthropic', candidate)
  assert.equal(visible.status, 'visible')
  assert.equal(f.requests[0].url, 'https://api.anthropic.com/v1/models/claude-sonnet-5-5')
  assert.equal(f.requests[0].headers.get('x-api-key'), candidate)
  const stored = await f.providers.verifyDirectProvider(f.owner, 'openai')
  assert.equal(stored.status, 'visible')
  assert.equal(f.requests[1].url, 'https://api.openai.com/v1/models/gpt-6.2-sol')
  assert.equal(f.requests[1].headers.get('authorization'), 'Bearer ' + f.env.OPENAI_API_KEY)
  for (const [code, result] of [[401, 'rejected'], [403, 'restricted'], [404, 'unavailable'], [429, 'limited']]) {
    f.network.status = code
    const checked = await f.providers.verifyDirectProvider(f.owner, 'openai', candidate)
    assert.equal(checked.status, result)
    assert.ok(!JSON.stringify(checked).includes(candidate))
  }
  f.network.status = 200; f.network.invalid = true
  await assert.rejects(f.providers.verifyDirectProvider(f.owner, 'anthropic'), e => e.status === 502)
  await assert.rejects(f.providers.verifyDirectProvider('other', 'anthropic'), e => e.status === 403)
  await assert.rejects(f.providers.verifyDirectProvider(f.owner, 'xai'), e => e.status === 400)
  assert.ok(f.requests.every(r => r.method === 'GET' && r.body === undefined))
})
