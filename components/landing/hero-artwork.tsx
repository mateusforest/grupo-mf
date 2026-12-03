'use client'

import Image from 'next/image'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export function HeroArtwork({ src = '/editorial/prisma-mf.webp' }: { src?: string }) {
  const [paused, setPaused] = useState(false)
  const plane = useRef<HTMLDivElement>(null)
  const artwork = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = artwork.current
    if (!node) return
    let visible = true
    const sync = () => { node.dataset.inactive = String(!visible || document.hidden) }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(node)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  function resetPosition() {
    plane.current?.style.removeProperty('--drift-x')
    plane.current?.style.removeProperty('--drift-y')
  }
  return (
    <div ref={artwork} className="mf-artwork" data-paused={paused} onPointerLeave={resetPosition}
      onPointerMove={event => {
        if (paused || event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const box = event.currentTarget.getBoundingClientRect()
        plane.current?.style.setProperty('--drift-x', ((event.clientX - box.left) / box.width - 0.5) * 15 + 'px')
        plane.current?.style.setProperty('--drift-y', ((event.clientY - box.top) / box.height - 0.5) * 12 + 'px')
      }}>
      <div ref={plane} className="mf-artwork-plane">
        <Image src={src} width={1320} height={880} priority alt="" className="mf-artwork-image" sizes="(max-width: 760px) 96vw, 55vw" />
      </div>
      <button type="button" className="mf-artwork-control" aria-label={paused ? 'Retomar animação da escultura' : 'Pausar animação da escultura'} onClick={() => { resetPosition(); setPaused(!paused) }}>
        {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
      </button>
    </div>
  )
}
