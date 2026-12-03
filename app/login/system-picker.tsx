import { ArrowUpRight } from 'lucide-react'
import { LOGIN_SYSTEMS, PRODUCT_SHORTCUTS, type LoginSystem } from './systems'
import styles from './login.module.css'

function Mark({ system }: { system: LoginSystem }) {
  const src = system.id === 'control-center' ? '/brand/grupo-mf-symbol.webp' : '/logos/' + system.id + '.webp'
  return <span className={styles.systemMark} aria-hidden="true"><img src={src} alt="" width={28} height={28} /></span>
}

export function SystemPicker({ selected }: { selected: LoginSystem['id'] }) {
  return (
    <nav className={styles.systems} aria-label="Escolha o sistema">
      {LOGIN_SYSTEMS.map(system => (
        <a
          key={system.id}
          href={system.href}
          className={styles.system}
          aria-current={system.id === selected ? 'page' : undefined}
        >
          <Mark system={system} />
          <span className={styles.systemText}>
            <strong>{system.name}</strong>
            <small>{system.description}</small>
          </span>
        </a>
      ))}
    </nav>
  )
}

export function ProductShortcuts() {
  return (
    <nav className={styles.products} aria-labelledby="outros-produtos">
      <p id="outros-produtos" className={styles.productsTitle}>Outros produtos</p>
      <ul>
        {PRODUCT_SHORTCUTS.map(product => (
          <li key={product.id}>
            <a href={product.href} target="_blank" rel="noopener noreferrer">
              <img src={product.logo} alt="" width={22} height={22} />
              <span>{product.name}</span>
              <ArrowUpRight size={13} aria-hidden="true" />
              <span className={styles.srOnly}> (abre o login em nova aba)</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
