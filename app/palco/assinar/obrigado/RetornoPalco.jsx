'use client'

import { useSearchParams } from 'next/navigation'
import styles from '../../compra.module.css'
import { retornoPalco } from '@/lib/palco-checkout.mjs'

export default function RetornoPalco() {
  const busca = useSearchParams()
  const { titulo, texto } = retornoPalco(busca)
  const status = busca.get('status') || busca.get('collection_status')
  const aprovado = status === 'approved'
  const recusado = ['rejected', 'failure', 'failed', 'cancelled', 'canceled'].includes(status)
  return (
    <>
      <span aria-hidden="true" className={styles.icone} data-recusado={recusado}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          {aprovado ? <path d="m8 12 3 3 5-6" /> : <path d="M12 8v4m0 4h.01" />}
        </svg>
      </span>
      <div className="grid gap-2">
        <h1>{titulo}</h1>
        <p className="text-base leading-[1.55] text-[#3d3d3d]">{texto}</p>
      </div>
      {recusado
        ? <a href="/palco/assinar" className={styles.botao}>Tentar de novo</a>
        : <a href="/palco/baixar" className={styles.botao}>Baixar o Palco para Windows</a>}
    </>
  )
}
