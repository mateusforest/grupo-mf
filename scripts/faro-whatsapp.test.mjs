import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { validState } from '../lib/commercial/faro-data.mjs'

// As funções vivem dentro da página do Faro. O teste roda o mesmo trecho que vai ao ar.
const html = readFileSync(new URL('../lib/commercial/views/faro.html', import.meta.url), 'utf8')
const block = html.slice(html.indexOf('/*wa:start*/'), html.indexOf('/*wa:end*/'))
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const today = () => '2026-12-03'
const wa = new Function('esc', 'today', block + '\nreturn { waPhone, waOpening, waUrl, waLink, waEvent, waDue, setOwner: v => { waOwner = v } }')(esc, today)

test('the phone comes out of the contact line with country code', () => {
  assert.equal(wa.waPhone('54 3231-0000 · contato@empresa.com.br · www.empresa.com.br'), '555432310000')
  assert.equal(wa.waPhone('(54) 99999-1234'), '5554999991234')
  assert.equal(wa.waPhone('+55 54 9 9999-1234'), '5554999991234')
  assert.equal(wa.waPhone('55 3222-1234'), '555532221234', 'DDD 55 is an area code, not the country code')
  assert.equal(wa.waPhone('contato2023@empresa.com.br · www.empresa.com.br'), '')
  assert.equal(wa.waPhone(''), '')
  assert.equal(wa.waPhone('CNPJ 12345678000190'), '', 'a CNPJ is not a phone')
  assert.equal(wa.waPhone('12.345.678/0001-90 · (54) 3231-0000'), '555432310000')
})

test('the opening uses the campaign text, then the offer default, then a generic one', () => {
  const spatial = { name: 'EME Spatial', plan: {} }
  wa.setOwner(false)
  assert.equal(wa.waOpening(spatial, ' Susin Incorporadora '), 'Olá! Falo com Susin Incorporadora? Aqui é a equipe EME Spatial. Posso mostrar em 10 minutos como funciona o nosso trabalho?',
    'a customer never gets the house texts, even with the same company name')
  wa.setOwner(true)
  assert.match(wa.waOpening(spatial, ' Susin Incorporadora '), /^Olá! Falo com a Susin Incorporadora\? .*visita 3D/)
  assert.equal(wa.waOpening({ name: 'EME Spatial', plan: { opening: 'Oi, {nome}! Tudo bem, {nome}?' } }, 'Possapp'), 'Oi, Possapp! Tudo bem, Possapp?')
  assert.match(wa.waOpening({ name: 'Pingou', plan: { name: 'Pingou Pro' } }, 'Mercado X'), /Mercado X.*Pingou Pro/)
  assert.ok(!/\{nome\}/.test(wa.waOpening({ name: 'Atenda', plan: {} }, 'X')))
})

test('the link opens WhatsApp with the message encoded, and nothing without a phone', () => {
  const c = { name: 'EME Select', plan: {} }
  const url = wa.waUrl(c, 'Imobiliária & Cia', '54 3231-0000')
  assert.ok(url.startsWith('https://wa.me/555432310000?text='))
  assert.equal(decodeURIComponent(url.split('?text=')[1]), wa.waOpening(c, 'Imobiliária & Cia'))
  assert.equal(wa.waUrl(c, 'Sem telefone', 'so@email.com'), '')
  assert.equal(wa.waLink(c, 'Sem telefone', 'so@email.com', 'whats'), '')
  const link = wa.waLink(c, 'A "B" <C>', '54 3231-0000', 'lead:whats:abc')
  assert.match(link, /^<a class="button" href="https:\/\/wa\.me\/555432310000\?text=[^"<>]+" target="_blank" rel="noopener" data-action="lead:whats:abc">Chamar no WhatsApp<\/a>$/)
})

test('a deal opened from the inbox keeps the workspace valid', () => {
  const deal = { id: 'd1', name: 'Susin', contact: '54 3231-0000', origin: 'Editor MF', next: 'Retornar se não houver resposta', due: wa.waDue(),
    stage: 'conversation', amount: 0, paid: 0, events: [{ date: today(), note: 'Entrada recebida.' }, wa.waEvent()] }
  assert.match(deal.due, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(validState({ companies: [{ id: 'c1', name: 'EME Spatial', plan: { opening: 'Oi, {nome}' }, deals: [deal],
    inbox: [{ id: 'i1', name: 'Susin', contact: '54 3231-0000', origin: 'Editor MF', signal: '', created: '', consent: '', status: 'converted', dealId: 'd1' }] }] }))
})

test('a deal date is a calendar date or empty, nothing else', () => {
  const state = due => ({ companies: [{ id: 'c1', name: 'X', plan: {}, deals: [
    { id: 'd1', name: 'A', contact: '', origin: '', next: '', due, stage: 'signal', amount: 0, paid: 0, events: [] }] }] })
  assert.ok(validState(state('')))
  assert.ok(validState(state('2026-12-05')))
  assert.ok(!validState(state('<xmp>')))
  assert.ok(!validState(state('05/12/2026')))
})
