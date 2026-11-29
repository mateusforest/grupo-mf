// Each export runs in a disposable worker so the browser reclaims the WASM heap.
self.onmessage = async ({ data }) => {
  try {
    importScripts('./core/ffmpeg-core.js')
    const coreURL = new URL('./core/ffmpeg-core.js', self.location.href).href
    const wasmURL = new URL('./core/ffmpeg-core.wasm', self.location.href).href
    const core = await createFFmpegCore({ mainScriptUrlOrBlob: coreURL + '#' + btoa(JSON.stringify({ wasmURL })) })
    core.FS.writeFile('source', new Uint8Array(await data.file.arrayBuffer()))
    const args = ['-protocol_whitelist', 'file,pipe']
    if (data.video) args.push('-ss', String(data.start))
    args.push('-i', 'source', '-map', '0:v:0')
    const filters = []
    if (data.rotation === 'right') filters.push('transpose=1')
    if (data.rotation === 'left') filters.push('transpose=2')
    if (data.video) filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2')
    if (filters.length) args.push('-vf', filters.join(','))
    const output = data.video ? 'clip.mp4' : 'foto.jpg'
    if (data.video) {
      args.push('-t', String(data.end - data.start), '-map', '0:a?', '-c:v', 'libx264', '-preset', 'ultrafast',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart')
    } else {
      args.push('-frames:v', '1', '-q:v', '2')
    }
    core.exec(...args, '-threads', '1', output)
    if (core.ret !== 0) throw new Error('export')
    const bytes = core.FS.readFile(output)
    self.postMessage({ blob: new Blob([bytes], { type: data.video ? 'video/mp4' : 'image/jpeg' }) })
  } catch { self.postMessage({ error: true }) }
}
