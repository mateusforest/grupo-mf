import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { first, apply, sellerView, invitation } from '../lib/commercial/trato-core.mjs'
import { inviteAllowed } from '../lib/commercial/trato-invite.mjs'

const now = Date.UTC(2026, 11, 3)
function withProposal() {
  const s = first()
  apply(s, 'ana', { action: 'profile', name: 'Ana', contact: 'ana@example.test' }, now)
  apply(s, 'ana', { action: 'ad', title: 'Sala', category: 'Imóvel', region: 'Vacaria (RS)', url: 'https://example.com/a', price: 100 }, now)
  apply(s, 'ana', { action: 'propose', ad: s.ads[0].id, rate: 500, days: 30, terms: 'Divulgar no Instagram.' }, now)
  return s
}
const answer = { action: 'approve', responder: 'Bruno', responderContact: '54 99999-0000' }

test('quem propôs não responde ao próprio convite', () => {
  const s = withProposal()
  assert.throws(() => apply(s, null, answer, now, s.deals[0].token, 'ana'), /próprio convite/)
  assert.equal(s.deals[0].stage, 'pending')
})

test('o responsável aprova e deixa nome e contato', () => {
  const s = withProposal()
  apply(s, null, answer, now, s.deals[0].token, '')
  assert.equal(s.deals[0].stage, 'approved')
  assert.equal(s.deals[0].responder, 'Bruno')
  assert.equal(s.deals[0].responderContact, '54 99999-0000')
})

test('outro vendedor logado pode responder como responsável', () => {
  const s = withProposal()
  apply(s, null, answer, now, s.deals[0].token, 'carla')
  assert.equal(s.deals[0].stage, 'approved')
})

test('sem contato de quem responde a decisão não vale', () => {
  const s = withProposal()
  assert.throws(() => apply(s, null, { action: 'approve', responder: 'Bruno' }, now, s.deals[0].token), /telefone ou e-mail/)
  assert.equal(s.deals[0].stage, 'pending')
})

test('o convite avisa quando quem abriu foi quem propôs', () => {
  const s = withProposal()
  assert.equal(invitation(s, s.deals[0].token, now, 'ana').own, true)
  assert.equal(invitation(s, s.deals[0].token, now, '').own, false)
  assert.equal(sellerView(s, 'ana', now).deals.length, 1)
})

test('criar conta exige o código de convite certo', () => {
  const digest = createHash('sha256').update('codigo-de-teste').digest('hex')
  assert.equal(inviteAllowed('codigo-de-teste', digest), true)
  assert.equal(inviteAllowed('  codigo-de-teste ', digest), true)
  assert.equal(inviteAllowed('outro', digest), false)
  assert.equal(inviteAllowed('', digest), false)
  assert.equal(inviteAllowed('codigo-de-teste', ''), false)
  assert.equal(inviteAllowed('codigo-de-teste', null), false)
})

test('a página do Trato carrega a mesma regra do servidor', () => {
  const core = readFileSync(new URL('../lib/commercial/trato-core.mjs', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  const page = readFileSync(new URL('../lib/commercial/views/trato.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  const rules = core.slice(0, core.indexOf('export {'))
  assert.ok(page.includes(rules))
})

test('pelo endereço do convite, o servidor barra quem propôs e aceita o responsável', async () => {
  const { serve } = await import('../lib/commercial/trato-service.mjs')
  const s = withProposal()
  let saved = JSON.stringify(s)
  const store = {
    get: async () => ({ etag: 'e', json: async () => JSON.parse(saved) }),
    put: async (_key, body) => { saved = body; return true },
  }
  const url = 'https://x.test/trato/api/convite/' + s.deals[0].token
  const post = () => new Request(url, { method: 'POST', headers: { origin: 'https://x.test', 'content-type': 'application/json' }, body: JSON.stringify(answer) })
  const own = await serve(post(), store, null, '', 'ana')
  assert.equal(own.status, 400)
  assert.equal(JSON.parse(saved).deals[0].stage, 'pending')
  assert.equal((await (await serve(new Request(url), store, null, '', 'ana')).json()).own, true)
  const ok = await serve(post(), store, null, '', '')
  assert.equal(ok.status, 200)
  assert.equal(JSON.parse(saved).deals[0].stage, 'approved')
})
