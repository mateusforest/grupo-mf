import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import styles from './login.module.css'

export function AccessFrame({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <div className={'mf-public ' + styles.page}>
      <header className={styles.header}>
        <a href="/" className="mf-brand" aria-label="Grupo MF — início"><BrandLogo priority /></a>
        <a href="/" className={styles.back}><ArrowLeft size={15} aria-hidden="true" /> Voltar ao site</a>
      </header>
      <main id="conteudo" className={styles.main}>
        <div className={styles.introduction}>
          <p className="mf-eyebrow">Grupo MF / Gestão do ecossistema</p>
          <h1>Control <br /><span>Center.</span></h1>
          <p className={styles.description}>Produtos, operação e resultados.<br />Uma visão integrada do Grupo MF.</p>
          <div className={styles.signature}>Clareza para decidir. Espaço para crescer.</div>
        </div>
        <section className={styles.panel} aria-labelledby={titleId}>{children}</section>
      </main>
      <footer className={styles.footer}><span>Grupo MF</span><span>Tecnologia. Inovação. Novos caminhos.</span></footer>
    </div>
  )
}
