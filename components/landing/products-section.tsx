import { ProductExplorer } from './product-explorer'

export function ProductsSection() {
  return (
    <section id="produtos" className="mf-portfolio" aria-labelledby="products-title">
      <div className="mf-container" id="ecossistema">
        <div className="mf-editorial-heading">
          <div>
            <p className="mf-kicker"><i aria-hidden="true" /> Portfólio</p>
            <h2 id="products-title">O que criamos.</h2>
          </div>
          <p>Conheça os produtos do Grupo MF e explore os projetos que estamos testando.</p>
        </div>
        <ProductExplorer />
      </div>
    </section>
  )
}
