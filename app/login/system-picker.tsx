import { ArrowUpRight } from 'lucide-react'
import { LOGIN_SYSTEMS, PRODUCT_SHORTCUTS, type LoginSystem } from './systems'
import styles from './login.module.css'

function Mark({ system }: { system: LoginSystem }) {
  if (system.id === 'control-center') {
    return <span className={styles.systemMark + ' ' + styles.markGroup} aria-hidden="true"><img src="/mf-logo.png" alt="" /></span>
  }
  return <span className={styles.systemMark + ' ' + (system.id === 'faro' ? styles.markFaro : styles.markTrato)} aria-hidden="true">{system.name[0]}</span>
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
