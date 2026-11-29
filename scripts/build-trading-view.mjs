import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Build from the installed private desk. Its compiled interface stays on the station.
const root = resolve(process.argv[2])
const out = resolve(process.argv[3])
mkdirSync(out, { recursive: true })
const local = createRequire(join(root, 'package.json'))
const { build } = await import(pathToFileURL(local.resolve('vite')).href)
const prefix = '/api/trading/desk'
const plugin = {
  name: 'portal-desk', enforce: 'pre',
  transform(source, id) {
    const file = id.replaceAll('\\','/')
    if (file.endsWith('/src/main.tsx')) return source.replace('<BrowserRouter>', '<BrowserRouter basename="' + prefix + '/view">')
    if (file.endsWith('/src/api.ts')) return source.replace('await fetch(url,', "await fetch('" + prefix + "/data' + url.slice(4),")
      .replace('if (!r.ok)', "window.parent.postMessage({deskResponse:true,ok:r.ok,ms:Number(r.headers.get('X-MF-Roundtrip')),path:url.split('?')[0]},location.origin); if (!r.ok)")
    if (file.endsWith('/src/pages/Visualizador.tsx')) return source
      .replace('useState<Aba>("replay")', 'useState<Aba>(qs.get("aba")==="mercado" ? "mercado" : "replay")')
      .replace('api.candles("yf", tf, 3000)', 'api.candles("mt5", tf, 3000)')
      .replace('Ibovespa com a média de 9 períodos', 'WIN contínuo · candles fechados e média de 9 períodos')
      .replace('{d.error ?', '{d.data?.ultimo && <p className="px-4 pt-3 text-xs">Último candle: {new Date(d.data.ultimo.time * 1000).toLocaleString("pt-BR", {timeZone:"UTC"})} · horário do servidor MT5</p>}{d.error ?')
    if (file.endsWith('.tsx')) return source.replaceAll('href="/conta-real"', 'href="' + prefix + '/view/conta-real"')
      .replaceAll('href="/api/conta-real/', 'href="' + prefix + '/data/conta-real/')
    return null
  },
}
await build({root, configFile:join(root,'vite.config.ts'), plugins:[plugin], build:{outDir: join(out,'assets-build'), emptyOutDir:true}})
const dist = join(out,'assets-build')
const html = readFileSync(join(dist,'index.html'),'utf8')
  .replace(/<script[^>]+src="(\/assets\/[^"]+)"[^>]*><\/script>/, (_, asset) =>
    '<script type="module">' + readFileSync(join(dist,asset),'utf8').replace(/<\/script/gi,'<\\/script') + '</script>')
  .replace(/<link[^>]+href="(\/assets\/[^"]+\.css)"[^>]*>/, (_, asset) => '<style>' + readFileSync(join(dist,asset),'utf8') + '</style>')
writeFileSync(join(out,'desk.html'), html)
const score = readFileSync(join(root,'../backend/painel_mc.html'),'utf8')
  .replaceAll("'/api/", "'" + prefix + "/data/").replace('if(window.EventSource', 'if(false && window.EventSource')
writeFileSync(join(out,'placar.html'), score)
