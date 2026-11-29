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
  const video = file?.type.startsWith('video/')
  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => () => { if (output) URL.revokeObjectURL(output) }, [output])
  useEffect(() => () => { worker.current?.terminate() }, [])

  function stop() {
    worker.current?.terminate()
    worker.current = null
    setBusy(false)
  }
  function exportFile() {
    if (!file || busy) return
    setOutput(''); setError('')
    if (video && (!start.trim() || !end.trim() || +start < 0 || +end > duration || !(+end > +start))) {
      setError('Escolha um trecho dentro da duração do vídeo.'); return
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
    task.postMessage({ file, rotation, video, start: +start, end: +end })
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
