import Link from 'next/link'
import { LogoMark } from '@/components/Logo'
import styles from './compra.module.css'

export default function CompraLayout({ titulo, descricao, retorno = false, children }) {
  return (
    <div className={styles.pagina} data-compra-palco="">
      <div className={styles.cabecalho}>
        <div>
          <Link href="/" aria-label="Trilha Viva, página inicial" className={styles.marca}>
            <LogoMark size={28} />
            <strong>Trilha Viva</strong>
          </Link>
          <span>
            {retorno ? null : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="18" height="11" x="3" y="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            )}
            {retorno ? 'Pagamento do Palco' : 'Pagamento seguro'}
          </span>
        </div>
      </div>
      <div className={retorno ? styles.retorno : styles.conteudo}>
        {titulo ? (
          <div className={styles.intro}>
            <h1>{titulo}</h1>
            <p>{descricao}</p>
          </div>
        ) : null}
        {children}
      </div>
      {retorno ? (
        <div className={styles.rodape}>
          Dúvidas? <a href="mailto:trilhaviva.suporte@gmail.com">trilhaviva.suporte@gmail.com</a>
        </div>
      ) : (
        <div className={styles.rodapeCompra}>
          <div>
            <nav aria-label="Informações da compra">
              <a href="mailto:trilhaviva.suporte@gmail.com">Dúvidas na compra: trilhaviva.suporte@gmail.com</a>
              <Link href="/termos">Termos de uso</Link>
              <Link href="/privacidade">Privacidade</Link>
            </nav>
            <p>Trilha Viva — Pix ou cartão, processado pelo Mercado Pago</p>
          </div>
        </div>
      )}
    </div>
  )
}
