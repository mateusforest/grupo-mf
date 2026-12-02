import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' }

export function readView(product: 'faro' | 'trato') {
  return readFile(path.join(process.cwd(), 'lib/commercial/views', product + '.html'), 'utf8')
}
export function html(content: string, status = 200) {
  return new Response(content, { status, headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' } })
}
export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: privateHeaders })
}
