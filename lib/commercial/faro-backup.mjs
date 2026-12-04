// Cópia de segurança do Faro. Regras puras: o servidor guarda uma cópia por dia
// em 7 vagas (uma por dia da semana, a da semana passada é trocada pela nova),
// e qualquer cópia pode ser baixada como arquivo e restaurada pela tela.
import { validState } from './faro-data.mjs'

export const BACKUP_KIND = 'faro-backup'
export const BACKUP_SLOTS = 7

// Dia no horário de Brasília (UTC-3, sem horário de verão desde 2019).
export function backupDay(nowIso) {
  const t = Date.parse(nowIso)
  if (!Number.isFinite(t)) throw Error('Data inválida.')
  const local = new Date(t - 3 * 3600 * 1000)
  return { date: local.toISOString().slice(0, 10), slot: local.getUTCDay() }
}

export const slotKey = (userId, slot) => 'backup/' + userId + '/' + slot

// A cópia do dia é a carteira como estava antes da primeira gravação do dia.
export function needsSnapshot(existing, date) {
  return !existing || existing.date !== date
}

export function snapshot(data, date, created) {
  return { date, created, data }
}

export function backupFile(data, created, source = 'atual') {
  return { kind: BACKUP_KIND, version: 1, created, source, data }
}

export function backupName(date) {
  return 'faro-copia-' + date + '.json'
}

export function readBackup(text) {
  let parsed
  try { parsed = typeof text === 'string' ? JSON.parse(text) : text } catch { throw Error('O arquivo não é uma cópia do Faro.') }
  if (!parsed || parsed.kind !== BACKUP_KIND || parsed.version !== 1) throw Error('O arquivo não é uma cópia do Faro.')
  if (!validState(parsed.data)) throw Error('A cópia está danificada ou incompleta.')
  return parsed.data
}

export function summarize(entry) {
  const companies = entry?.data?.companies ?? []
  return {
    date: entry.date,
    companies: companies.length,
    deals: companies.reduce((n, c) => n + (c.deals?.length ?? 0), 0),
  }
}
