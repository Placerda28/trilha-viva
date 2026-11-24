import CompraLayout from '../CompraLayout'
import styles from '../compra.module.css'
import CompraPalco from '../CompraPalco'
import InicioCheckout from '../InicioCheckout'

export const metadata = {
  title: 'Assinar o Palco',
  description: 'Escolha sua assinatura do Palco, o programa da Trilha Viva para tocar VS no culto.',
  alternates: { canonical: '/palco/assinar' },
  robots: { index: false, follow: false },
}

export default function AssinarPalco() {
  return (
    <>
      <InicioCheckout />
      <CompraLayout titulo="Assine o Palco" descricao="Toque VS no culto com o programa da Trilha Viva para Windows.">
        <div className={styles.colunas}>
          <CompraPalco />
          <aside className="max-w-[600px] border-t border-ink pt-5">
            <h2 className="text-[26px] font-bold leading-tight">Tudo o que o culto pede, numa tela só</h2>
            <ul className="mt-3 divide-y divide-[#e3e3e1] text-base text-[#3d3d3d]">
              <li className="py-3">A música dividida em partes</li>
              <li className="py-3">Clique e guia no fone</li>
              <li className="py-3">Setlist do culto</li>
              <li className="py-3">Pad para as transições</li>
              <li className="py-3">Funciona sem internet</li>
            </ul>
          </aside>
        </div>
      </CompraLayout>
    </>
  )
}
