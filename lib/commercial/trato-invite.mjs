// Criar conta no Trato é só por convite: o código é conferido contra o resumo
// guardado na configuração (MF_TRATO_INVITE_DIGEST). Sem resumo, o cadastro fica fechado.
import { createHash, timingSafeEqual } from 'node:crypto'

export function inviteAllowed(code, digestHex) {
  if (typeof code !== 'string' || !code.trim() || typeof digestHex !== 'string' || !/^[a-f0-9]{64}$/.test(digestHex)) return false
  return timingSafeEqual(createHash('sha256').update(code.trim()).digest(), Buffer.from(digestHex, 'hex'))
}
