// Each export runs in a disposable worker so the browser reclaims the WASM heap.
self.onmessage = async ({ data }) => {
  try {
    importScripts('./core/ffmpeg-core.js')
    const coreURL = new URL('./core/ffmpeg-core.js', self.location.href).href
    const wasmURL = new URL('./core/ffmpeg-core.wasm', self.location.href).href
    const core = await createFFmpegCore({ mainScriptUrlOrBlob: coreURL + '#' + btoa(JSON.stringify({ wasmURL })) })
    core.FS.writeFile('source', new Uint8Array(await data.file.arrayBuffer()))
    const args = ['-protocol_whitelist', 'file,pipe', '-ss', String(data.start), '-i', 'source', '-map', '0:v:0']
    const filters = []
    if (data.rotation === 'right') filters.push('transpose=1')
    if (data.rotation === 'left') filters.push('transpose=2')
    filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2')
    args.push('-vf', filters.join(','), '-t', String(data.end - data.start), '-map', '0:a?', '-c:v', 'libx264', '-preset', 'ultrafast',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart')
    const output = 'clip.mp4'
    core.exec(...args, '-threads', '1', output)
    if (core.ret !== 0) throw new Error('export')
    const bytes = core.FS.readFile(output)
    self.postMessage({ blob: new Blob([bytes], { type: 'video/mp4' }) })
  } catch { self.postMessage({ error: true }) }
}
