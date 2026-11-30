const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')

function load(file, imports) {
  const source = readFileSync(join(__dirname, '..', file), 'utf8')
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  new Function('require', 'exports', js)(id => imports[id] ?? require(id), exports)
  return exports
}

test('formulário do EME Select registra interesse uma vez na conta dona do link', async () => {
  const owner = '91817ccf-6d07-4055-9a32-afbe87db84d1'
  const other = 'e62635b6-aa4f-42a7-bab0-9bc0654c866c'
  const env = { MF_CENTRAL_HUB_ID: owner, MF_COMPANY_OWNER_ID: other }
  const states = new Map()
  let today = '2026-11-30'
  const capture = load('lib/central/capture.ts', {
    'server-only': {},
    '@/lib/company/owner': { canUseCommercialCenter: id => Object.values(env).includes(id) },
    '@/lib/env': { requireEnvValue: () => 'test-only-secret' },
    '@/lib/meta-w': { GOAL_DEADLINE: '2026-12-25', todayInSaoPaulo: () => today },
    '@/lib/meta-w-server': {
      async changePersonalGoal(ownerId, change) {
        const state = change(states.get(ownerId) ?? {})
        states.set(ownerId, state)
        return state
      },
    },
  })
  const mockMethod = { isSameOrigin: req => req.headers.get('origin') === new URL(req.url).origin }
  const { POST } = load('app/api/captar/route.ts', {
    '@/lib/auth/internal': mockMethod,
    '@/lib/central/capture': capture,
  })
  const invoke = (data, origin = 'https://portal.example') => POST(new Request('https://portal.example/api/captar', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(data),
  }))
  const requestBody = { name: 'Contato fixture', company: 'Imobiliária fixture', email: 'comprador@example.com',
    message: 'Solicito uma demonstração.', website: '' }

  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]))
  Object.assign(process.env, env)
  try {
    assert.equal(capture.emeselectCaptureLink('outsider'), null)
    const signature = capture.emeselectCaptureLink(owner).split('#')[1]
    assert.equal((await invoke({ ...requestBody, signature }, 'https://another.example')).status, 403)
    assert.equal((await invoke({ ...requestBody, signature: 'a'.repeat(43) })).status, 400)
    assert.equal((await invoke({ ...requestBody, signature, website: 'spam' })).status, 400)
    assert.equal(states.size, 0)
    assert.equal((await invoke({ ...requestBody, signature })).status, 201)
    assert.equal((await invoke({ ...requestBody, signature, email: ' COMPRADOR@EXAMPLE.COM ' })).status, 201)
    const [lead] = states.get(owner).commercialLeads
    assert.equal(states.get(owner).commercialLeads.length, 1)
    assert.equal(states.has(other), false)
    assert.equal(lead.projectId, 'eme-select')
    assert.equal(lead.stage, 'inbound')
    assert.equal(lead.nextContact, today)
    assert.match(lead.notes, /comprador@example\.com/)
    assert.equal(states.get(owner).opportunities, undefined)
    today = '2026-12-26'
    assert.equal((await invoke({ ...requestBody, signature })).status, 400)
    assert.equal(capture.emeselectCaptureLink(owner), null)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
