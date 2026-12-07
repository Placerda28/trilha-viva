import CompraLayout from '../../CompraLayout'
import styles from '../../compra.module.css'
import { Suspense } from 'react'
import RetornoPalco from './RetornoPalco'

export const metadata = {
  title: 'Retorno do pagamento do Palco',
  description: 'Confira o retorno do Mercado Pago e volte ao Palco.',
  alternates: { canonical: '/palco/assinar/obrigado' },
  robots: { index: false, follow: false },
}

export default function ObrigadoPalco() {
  return (
    <CompraLayout retorno>
      <div className={styles.cartao}>
        <Suspense fallback={<h1>Retorno do pagamento do Palco</h1>}>
          <RetornoPalco />
        </Suspense>
      </div>
    </CompraLayout>
  )
}
