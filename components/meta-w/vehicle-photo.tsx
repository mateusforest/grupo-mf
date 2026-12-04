import s from './vehicle-photo.module.css'

export function VehiclePhoto({ className }: { className: string }) {
  return <div className={className}>
    <img className={s.photo} src="/api/meta-w/foto" width={1650} height={1080}
      alt="BMW M3 CS Signal Green vista de frente em três quartos, com rodas bronze e capô de carbono." />
  </div>
}
