import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { first, apply, sellerView, invitation, feesDue, fee, TAXA_TRATO_BPS } from '../lib/commercial/trato-core.mjs'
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

test('a página do Trato usa as regras do servidor, sem cópia', () => {
  const page = readFileSync(new URL('../lib/commercial/views/trato.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  assert.match(page, /<script type="module">/)
  assert.match(page, /import \{first,apply,sellerView,invitation\} from '\/trato\/regras\.mjs'/)
  assert.doesNotMatch(page, /function apply\(|function sellerView\(|function invitation\(/)
  // O script da página precisa ser JavaScript válido.
  const script = page.slice(page.indexOf('<script type="module">') + 22, page.lastIndexOf('</script>'))
  assert.doesNotThrow(() => new Function(script.replace(/^import .*$/m, '')))
})

test('a rota publica as regras com o tipo de script e o arquivo entra no pacote', () => {
  const route = readFileSync(new URL('../app/trato/[[...path]]/route.ts', import.meta.url), 'utf8')
  assert.match(route, /\/trato\/regras\.mjs/)
  assert.match(route, /text\/javascript/)
  const config = readFileSync(new URL('../next.config.mjs', import.meta.url), 'utf8')
  assert.match(config, /'\/trato\/\*\*': \[[^\]]*trato-core\.mjs/)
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

const day = 86400000
function approvedWithBuyer() {
  const s = withProposal()
  apply(s, null, answer, now, s.deals[0].token, '')
  apply(s, 'ana', { action: 'buyer', id: s.deals[0].id, name: 'Carlos', contact: 'carlos@example.test' }, now)
  return s
}
const deal = s => s.deals[0]
const buyer = s => s.deals[0].buyers[0]
const sell = (s, sale) => apply(s, 'ana', { action: 'sale', id: deal(s).id, buyer: buyer(s).id, sale }, now)
const confirmSale = (s, sale = buyer(s).sale, viewer = '') => apply(s, null, { action: 'confirmSale', buyer: buyer(s).id, sale, responder: 'Bruno' }, now + day, deal(s).token, viewer)

test('ciclo completo: registrar, confirmar e a taxa fica devida', () => {
  const s = approvedWithBuyer()
  sell(s, 20000000) // R$ 200.000,00 a 5%
  assert.equal(buyer(s).commission, 1000000)
  assert.equal(sellerView(s, 'ana', now).deals[0].buyers[0].check, 'awaiting')
  assert.deepEqual(feesDue(s), [])
  assert.equal(invitation(s, deal(s).token, now).sales[0].check, 'awaiting')
  confirmSale(s)
  assert.equal(buyer(s).confirmedBy, 'Bruno')
  assert.equal(buyer(s).fee, fee(1000000))
  assert.equal(buyer(s).fee, Math.round(1000000 * TAXA_TRATO_BPS / 10000))
  assert.deepEqual(feesDue(s).map(f => [f.seller, f.fee]), [['ana', buyer(s).fee]])
  assert.equal(sellerView(s, 'ana', now).deals[0].buyers[0].check, 'confirmed')
  apply(s, 'ana', { action: 'paid', id: deal(s).id, buyer: buyer(s).id, reference: 'Pix 123' }, now + 2 * day)
  assert.equal(buyer(s).paid, true)
})

test('a taxa arredonda ao centavo', () => {
  assert.equal(fee(1005, 1000), 101)
  assert.equal(fee(1004, 1000), 100)
  assert.equal(fee(0), 0)
})

test('comissão só pode ser dada como recebida depois da confirmação', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  assert.throws(() => apply(s, 'ana', { action: 'paid', id: deal(s).id, buyer: buyer(s).id, reference: 'x' }, now), /confirmar a venda/)
})

test('quem propôs não confirma a própria venda', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  assert.throws(() => confirmSale(s, 100000, 'ana'), /próprio convite/)
  assert.equal(buyer(s).confirmed, undefined)
})

test('a confirmação precisa bater com o valor que está registrado', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  assert.throws(() => confirmSale(s, 90000), /valor da venda mudou/)
  assert.equal(buyer(s).confirmed, undefined)
})

test('o responsável contesta, o vendedor corrige e o responsável confirma', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  apply(s, null, { action: 'disputeSale', buyer: buyer(s).id, responder: 'Bruno', reason: 'Foi R$ 900.' }, now, deal(s).token)
  assert.equal(sellerView(s, 'ana', now).deals[0].buyers[0].check, 'disputed')
  assert.throws(() => apply(s, 'ana', { action: 'withdraw', id: deal(s).id }, now), /aguardam confirmação/)
  apply(s, 'ana', { action: 'editSale', id: deal(s).id, buyer: buyer(s).id, sale: 90000 }, now)
  assert.equal(buyer(s).commission, 4500)
  assert.equal(buyer(s).disputed, null)
  confirmSale(s, 90000)
  assert.throws(() => apply(s, 'ana', { action: 'editSale', id: deal(s).id, buyer: buyer(s).id, sale: 1 }, now), /ainda não foi confirmada/)
  assert.throws(() => apply(s, 'ana', { action: 'cancelSale', id: deal(s).id, buyer: buyer(s).id }, now), /não pode ser desfeita/)
  assert.throws(() => confirmSale(s, 90000), /já foi confirmada/)
})

test('desfazer uma venda ainda não confirmada', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  apply(s, 'ana', { action: 'cancelSale', id: deal(s).id, buyer: buyer(s).id }, now)
  assert.equal(buyer(s).sale, 0)
  assert.equal(invitation(s, deal(s).token, now).sales.length, 0)
  sell(s, 50000)
  assert.equal(buyer(s).commission, 2500)
})

test('editar a proposta só enquanto aguarda resposta', () => {
  const s = withProposal()
  apply(s, 'ana', { action: 'editDeal', id: deal(s).id, rate: 600, days: 60, terms: 'Instagram e WhatsApp.' }, now)
  assert.deepEqual([deal(s).rate, deal(s).days, deal(s).terms], [600, 60, 'Instagram e WhatsApp.'])
  assert.equal(invitation(s, deal(s).token, now).rate, 600)
  apply(s, null, answer, now, deal(s).token, '')
  assert.throws(() => apply(s, 'ana', { action: 'editDeal', id: deal(s).id, rate: 700, days: 60, terms: 'x' }, now), /aguarda resposta/)
  assert.throws(() => apply(s, 'bia', { action: 'editDeal', id: deal(s).id, rate: 700, days: 60, terms: 'x' }, now))
})

test('editar comprador antes da venda, sem repetir contato', () => {
  const s = approvedWithBuyer()
  apply(s, 'ana', { action: 'buyer', id: deal(s).id, name: 'Dora', contact: 'dora@example.test' }, now)
  apply(s, 'ana', { action: 'editBuyer', id: deal(s).id, buyer: buyer(s).id, name: 'Carlos Lima', contact: 'carlos@example.test' }, now)
  assert.equal(buyer(s).name, 'Carlos Lima')
  assert.throws(() => apply(s, 'ana', { action: 'editBuyer', id: deal(s).id, buyer: buyer(s).id, name: 'C', contact: 'DORA@example.test' }, now), /já foi apresentado/)
  sell(s, 1000)
  assert.throws(() => apply(s, 'ana', { action: 'editBuyer', id: deal(s).id, buyer: buyer(s).id, name: 'X', contact: 'x@x' }, now), /não muda/)
})

test('desistir encerra a parceria e libera o anúncio', () => {
  const s = withProposal()
  apply(s, 'ana', { action: 'withdraw', id: deal(s).id }, now)
  assert.equal(sellerView(s, 'ana', now).deals[0].stage, 'withdrawn')
  assert.throws(() => apply(s, null, answer, now, deal(s).token, ''), /já foi decidido/)
  assert.throws(() => apply(s, 'ana', { action: 'withdraw', id: deal(s).id }, now), /encerrada/)
  apply(s, 'ana', { action: 'propose', ad: s.ads[0].id, rate: 400, days: 30, terms: 'De novo.' }, now)
  assert.equal(s.deals.length, 2)
})

test('venda confirmada continua devendo a taxa mesmo depois da desistência', () => {
  const s = approvedWithBuyer()
  sell(s, 100000)
  confirmSale(s)
  apply(s, 'ana', { action: 'withdraw', id: deal(s).id }, now + 2 * day)
  assert.equal(feesDue(s).length, 1)
})

test('pelo endereço do convite, o responsável confirma a venda no servidor', async () => {
  const { serve } = await import('../lib/commercial/trato-service.mjs')
  const s = approvedWithBuyer()
  sell(s, 100000)
  let saved = JSON.stringify(s)
  const store = { get: async () => ({ etag: 'e', json: async () => JSON.parse(saved) }), put: async (_k, body) => { saved = body; return true } }
  const url = 'https://x.test/trato/api/convite/' + deal(s).token
  const body = { action: 'confirmSale', buyer: buyer(s).id, sale: 100000, responder: 'Bruno' }
  const res = await serve(new Request(url, { method: 'POST', headers: { origin: 'https://x.test', 'content-type': 'application/json' }, body: JSON.stringify(body) }), store, null, '', '')
  assert.equal(res.status, 200)
  assert.equal((await res.json()).sales[0].check, 'confirmed')
  assert.equal(feesDue(JSON.parse(saved)).length, 1)
})
