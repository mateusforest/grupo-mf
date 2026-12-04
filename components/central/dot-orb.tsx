'use client'

import { useEffect, useRef } from 'react'
import t from './team.module.css'

export function DotOrb({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || !canvas) return
    const size = 240
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = canvas.height = size * ratio
    ctx.scale(ratio, ratio)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const points = Array.from({ length: 52 }, (_, row) => {
      const latitude = (row + .5) / 52 * Math.PI
      const count = Math.ceil(148 * Math.sin(latitude))
      return Array.from({ length: count }, (_, col) => {
        const angle = (col + row * .38) / count * Math.PI * 2
        const fold = 3 * angle + 4 * latitude + 1.8 * Math.sin(2 * latitude - angle)
        const radius = 89 + 9 * Math.sin(fold) + 3 * Math.cos(3 * fold)
        const twist = angle + .5 * Math.sin(2.5 * latitude + angle)
        return [radius * Math.sin(latitude) * Math.cos(twist), radius * Math.cos(latitude), radius * Math.sin(latitude) * Math.sin(twist)]
      })
    }).flat()
    let frame = 0, visible = false, phase = .5, last = 0
    function paint() {
      if (!ctx) return
      ctx.clearRect(0, 0, size, size)
      const ca = Math.cos(phase), sa = Math.sin(phase)
      for (const [x,y,z] of points) {
        const u = x * ca + z * sa, depth = z * ca - x * sa
        const strength = (depth + 105) / 210
        const px = 120 + u * .96 - y * .27, py = 120 + y * .96 + u * .27
        ctx.fillStyle = depth > 40 ? '#a5bdff' : '#5481ff'
        ctx.globalAlpha = .14 + .81 * strength * strength
        ctx.fillRect(px, py, .65 + strength * .9, .65 + strength * .9)
      }
      ctx.globalAlpha = 1
    }
    function tick(now: number) {
      if (now - last >= 44) {
        phase += Math.min(now - last, 70) * .00019
        last = now
        paint()
      }
      frame = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (active && visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync() })
    observer.observe(canvas)
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    paint()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [active])
  return <canvas ref={ref} width={240} height={240} className={t.orb} aria-hidden="true" />
}
