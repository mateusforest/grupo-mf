'use client'

import { useEffect, useRef, useState } from 'react'

export function MediaEditor() {
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState('')
  const [output, setOutput] = useState('')
  const [start, setStart] = useState('0')
  const [end, setEnd] = useState('')
  const [duration, setDuration] = useState(0)
  const [rotation, setRotation] = useState('none')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)
  const video = file?.type.startsWith('video/')
  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => () => { if (output) URL.revokeObjectURL(output) }, [output])
  useEffect(() => () => { generation.current++; worker.current?.terminate() }, [])

  function stop() {
    generation.current++
    worker.current?.terminate()
    worker.current = null
    setBusy(false)
  }
  async function exportFile() {
    if (!file || busy) return
    setOutput(''); setError('')
    if (video && (!start.trim() || !end.trim() || +start < 0 || +end > duration || !(+end > +start))) {
      setError('Escolha um trecho dentro da duração do vídeo.'); return
    }
    if (!video) {
      const ticket = ++generation.current
      setBusy(true)
      try {
        const image = new Image()
        image.src = preview
        await image.decode()
        const canvas = document.createElement('canvas')
        const turned = rotation !== 'none'
        canvas.width = turned ? image.naturalHeight : image.naturalWidth
        canvas.height = turned ? image.naturalWidth : image.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error()
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.translate(canvas.width / 2, canvas.height / 2)
        if (turned) ctx.rotate((rotation === 'right' ? 1 : -1) * Math.PI / 2)
        ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2)
        const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94))
        if (!jpeg) throw new Error()
        if (ticket === generation.current) setOutput(URL.createObjectURL(jpeg))
      } catch { if (ticket === generation.current) setError('Não foi possível abrir a foto. Tente um arquivo JPEG, PNG ou WebP.') }
      finally { if (ticket === generation.current) setBusy(false) }
      return
    }
    const task = new Worker('/editor/export.js')
    worker.current = task
    setBusy(true)
    function fail() { setError('A exportação falhou. Verifique o formato e a memória disponível.'); stop() }
    task.onerror = fail
    task.onmessage = ({ data }) => {
      if (!(data.blob instanceof Blob)) { fail(); return }
      setOutput(URL.createObjectURL(data.blob))
      stop()
    }
    task.postMessage({ file, rotation, start: +start, end: +end })
  }
  const field = 'mt-1 block w-full rounded-lg border bg-background px-3 py-2'
  return <section id="edicao" className="space-y-4 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Editar foto ou vídeo</h2>
    <p className="text-sm text-muted-foreground">Corte um trecho de vídeo ou gire uma imagem. O arquivo é processado no seu navegador.</p>
    <label className="block text-sm">Arquivo de mídia<input disabled={busy} type="file" accept="image/*,video/*" className={field} onChange={e => {
      setFile(e.target.files?.[0]); setOutput(''); setDuration(0); setEnd(''); setStart('0'); setRotation('none'); setError('')
    }} /></label>
    {file && preview && <><div className="grid min-h-24 place-items-center overflow-hidden rounded-lg bg-black">
      {video ? <video controls src={preview} className="max-h-72 max-w-full" onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d)) { setDuration(d); setEnd(String(d)) } }} /> :
        <img src={preview} alt="Prévia do arquivo escolhido" className="max-h-72 max-w-full object-contain" />}
    </div><fieldset disabled={busy} className="flex flex-wrap items-end gap-4" onChange={() => setOutput('')}>
      {video && <>
        <label className="w-28 text-sm">Início (s)<input className={field} type="number" min="0" step="any" max={duration} value={start} onChange={e => setStart(e.target.value)} /></label>
        <label className="w-28 text-sm">Fim (s)<input className={field} type="number" min="0" step="any" max={duration} value={end} onChange={e => setEnd(e.target.value)} /></label>
      </>}
      <label className="text-sm">Rotação<select className={field} value={rotation} onChange={e => setRotation(e.target.value)}><option value="none">Original</option><option value="right">90° à direita</option><option value="left">90° à esquerda</option></select></label>
      <button disabled={video && !duration} className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={exportFile}>Exportar {video ? 'MP4' : 'JPEG'}</button>
    </fieldset></>}
    {busy && <p role="status">Exportando no navegador… <button className="underline" onClick={stop}>Cancelar</button></p>}
    {output && <a className="inline-block font-semibold underline" href={output} download={(file?.name.replace(/\.[^.]+$/, '') || 'editor-mf') + '-editado.' + (video ? 'mp4' : 'jpg')}>Baixar {video ? 'MP4' : 'JPEG'} editado</a>}
    {error && <p role="alert">{error}</p>}
  </section>
}
