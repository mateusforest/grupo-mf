import { LOGIN_SYSTEMS, type LoginSystem } from './systems'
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
