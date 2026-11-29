import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import type { GoalState } from './meta-w'

function deriveKey(ownerId: string, keyHex: string) {
  if (!/^[a-f0-9]{64}$/i.test(keyHex)) throw new Error('Chave da meta inválida.')
  return Buffer.from(hkdfSync('sha256', Buffer.from(keyHex, 'hex'), ownerId, 'mf-personal-goals/v1', 32))
}

export function encodeGoalSnapshot(ownerId: string, state: GoalState, keyHex: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(ownerId, keyHex), iv)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(state), 'utf8'), cipher.final()])
  return JSON.stringify({ v: 1, data: Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64') })
}

export function decodeGoalSnapshot(ownerId: string, envelope: string, keyHex: string): GoalState {
  const metadata = JSON.parse(envelope)
  if (metadata?.v !== 1 || typeof metadata.data !== 'string') throw new Error('Formato da meta inválido.')
  const packed = Buffer.from(metadata.data, 'base64')
  if (packed.length < 29) throw new Error('Registro da meta incompleto.')
  const decipher = createDecipheriv('aes-256-gcm', deriveKey(ownerId, keyHex), packed.subarray(0, 12))
  decipher.setAuthTag(packed.subarray(12, 28))
  return JSON.parse(Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8')) as GoalState
}
