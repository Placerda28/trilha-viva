import CompraLayout from '../CompraLayout'
import styles from '../compra.module.css'
import { Check } from '@/components/ui'
import { includes } from '@/lib/site'
import CompraPalco from '../CompraPalco'
import InicioCheckout from '../InicioCheckout'

export const metadata = {
  title: 'Acervo de VS para o Palco',
  description: 'Desbloqueie 2.000 VS gospel no Palco com um pagamento único.',
  alternates: { canonical: '/palco/vs' },
  robots: { index: false, follow: false },
}

export default function LojaVsPalco() {
  return (
    <>
      <InicioCheckout />
      <CompraLayout titulo="Um pagamento. O acervo inteiro." descricao="2.000 VS gospel para tocar no Palco, sem mensalidade.">
        <div className={styles.colunas}>
          <CompraPalco acervo />
          <aside className="max-w-[600px] border-t border-ink pt-5">
            <h2 className="text-[26px] font-bold leading-tight">Está tudo incluso</h2>
            <ul className="mt-3 divide-y divide-[#e3e3e1]">
              {includes.slice(0, 3).map(({ title, body }) => (
                <li key={title} className="flex items-start gap-3 py-4">
                  <Check className="mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-[15px] text-[#3d3d3d]">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </CompraLayout>
    </>
  )
}
