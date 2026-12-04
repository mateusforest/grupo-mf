import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { backupDay, backupFile, backupName, needsSnapshot, readBackup, slotKey, snapshot, summarize, BACKUP_SLOTS } from '../lib/commercial/faro-backup.mjs'
import { validState } from '../lib/commercial/faro-data.mjs'

const deal = (id, extra = {}) => ({ id, name: 'Susin', contact: '54 3231-0000', origin: 'Editor MF', next: '', due: '', stage: 'proposal', amount: 1250050, paid: 0, events: [{ date: '2026-12-01', note: 'Proposta enviada.' }], ...extra })
const state = { companies: [{ id: 'c1', name: 'EME Spatial', plan: {}, deals: [deal('d1'), deal('d2', { stage: 'lost' })],
  inbox: [{ id: 'i1', name: 'Possapp', contact: 'contato@possapp.com', origin: 'Formulário', signal: 'Quer visita 3D', created: '2026-12-02T10:00:00Z', consent: 'site', status: 'converted', dealId: 'd1' },
    { id: 'i2', name: '=HYPERLINK("x")', contact: '+55 54 9999', origin: 'Editor MF', signal: 'linha 1\nlinha 2; "aspas"', created: '2026-12-03T10:00:00Z', consent: '', status: 'pending', dealId: '' }] }] }

test('the daily copy follows Brasília time and rotates through 7 slots', () => {
  assert.deepEqual(backupDay('2026-12-05T02:30:00Z'), { date: '2026-12-04', slot: 5 }, '23h30 in Brasília is still Friday the 4th')
  assert.deepEqual(backupDay('2026-12-05T03:00:00Z'), { date: '2026-12-05', slot: 6 })
  assert.equal(BACKUP_SLOTS, 7)
  assert.equal(slotKey('u1', 3), 'backup/u1/3')
  assert.throws(() => backupDay('ontem'))
})

test('one copy per day: taken on the first save, skipped after', () => {
  assert.equal(needsSnapshot(null, '2026-12-04'), true)
  assert.equal(needsSnapshot({ date: '2026-11-27' }, '2026-12-04'), true, 'last week copy is replaced')
  assert.equal(needsSnapshot({ date: '2026-12-04' }, '2026-12-04'), false)
  const s = snapshot(state, '2026-12-04', '2026-12-04T12:00:00Z')
  assert.deepEqual(summarize(s), { date: '2026-12-04', companies: 1, deals: 2 })
})

test('a downloaded copy is read back only when it is a valid Faro workspace', () => {
  assert.ok(validState(state))
  const file = JSON.stringify(backupFile(state, '2026-12-04T12:00:00Z'))
  assert.deepEqual(readBackup(file), state)
  assert.equal(backupName('2026-12-04'), 'faro-copia-2026-12-04.json')
  assert.throws(() => readBackup('não é json'), /não é uma cópia/)
  assert.throws(() => readBackup(JSON.stringify({ kind: 'outro', version: 1, data: state })), /não é uma cópia/)
  assert.throws(() => readBackup(JSON.stringify(backupFile({ companies: [{ id: 'x' }] }, 'now'))), /danificada/)
})

// As funções de planilha vivem dentro da página. O teste roda o mesmo trecho que vai ao ar.
const html = readFileSync(new URL('../lib/commercial/views/faro.html', import.meta.url), 'utf8')
const block = html.slice(html.indexOf('/*exp:start*/'), html.indexOf('/*exp:end*/'))
const page = new Function(block + '\nreturn { csvCell, toCsv, dealsCsv, contactsCsv, fileSlug, readBackupFile }')()

test('spreadsheet cells are escaped and never run as formulas', () => {
  assert.equal(page.csvCell('Susin'), 'Susin')
  assert.equal(page.csvCell('a;b'), '"a;b"')
  assert.equal(page.csvCell('diz "oi"'), '"diz ""oi"""')
  assert.equal(page.csvCell('=1+1'), "'=1+1")
  assert.equal(page.csvCell('+55 54'), "'+55 54")
  assert.equal(page.csvCell('@SUM'), "'@SUM")
  assert.equal(page.csvCell(null), '')
  assert.ok(page.toCsv([['a']]).startsWith('\ufeff'), 'BOM so Excel reads accents')
})

test('deals export with money in reais and the stage in words', () => {
  const lines = page.dealsCsv(state.companies[0]).replace('\ufeff', '').trim().split('\r\n')
  assert.equal(lines.length, 3)
  assert.match(lines[0], /^Empresa;Oportunidade;Contato/)
  assert.equal(lines[1], 'EME Spatial;Susin;54 3231-0000;Editor MF;Proposta;12500,50;0,00;;;Proposta enviada.')
  assert.match(lines[2], /;Perdida;/)
})

test('contacts export includes the inbox and deals that did not come from it', () => {
  const csv = page.contactsCsv(state.companies[0])
  assert.match(csv, /EME Spatial;Possapp;contato@possapp\.com;Formulário;Quer visita 3D;2026-12-02;site;Virou negociação/)
  assert.match(csv, /"'=HYPERLINK\(""x""\)";'\+55 54 9999/)
  assert.match(csv, /"linha 1\nlinha 2; ""aspas"""/)
  assert.match(csv, /EME Spatial;Susin;54 3231-0000;Editor MF;;;;Negociação: Perdida/, 'd2 did not come from the inbox')
  assert.equal(csv.match(/Possapp/g).length, 1, 'd1 came from the inbox, listed once')
  assert.equal(page.contactsCsv({ name: 'X', deals: [] }), '\ufeffEmpresa;Nome;Contato;Origem;Sinal;Recebido em;Consentimento;Situação\r\n')
})

test('file names are safe and the page refuses files that are not copies', () => {
  assert.equal(page.fileSlug('EME Spatial · Vacaria/RS'), 'eme-spatial-vacaria-rs')
  assert.equal(page.fileSlug('***'), 'empresa')
  assert.equal(page.readBackupFile(JSON.stringify(backupFile(state, 'now'))).data.companies.length, 1)
  assert.throws(() => page.readBackupFile('{}'), /não é uma cópia/)
  assert.throws(() => page.readBackupFile('xx'), /não é uma cópia/)
})

test('the workspace takes the daily copy before saving and the backup route needs a login', () => {
  const ws = readFileSync(new URL('../app/api/faro/workspace/route.ts', import.meta.url), 'utf8')
  assert.ok(ws.indexOf('await keepDailyCopy(') < ws.lastIndexOf('const saved = await store.put(key'), 'copy before overwrite')
  assert.match(ws, /keepDailyCopy\(store, user\.id, key\)\.catch\(\(\) => null\)/, 'a failed copy never blocks the save')
  const route = readFileSync(new URL('../app/api/faro/backup/route.ts', import.meta.url), 'utf8')
  assert.match(route, /if \(!user\) return json\(\{ error: 'Entre para acessar suas empresas\.' \}, 401\)/)
  assert.match(route, /slotKey\(user\.id, slot\)/, 'each account only reads its own copies')
})
