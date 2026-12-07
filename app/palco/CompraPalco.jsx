'use client'

import { useEffect, useRef, useState } from 'react'
import { destinoMercadoPago, montarPedidoPalco, precosPalco } from '@/lib/palco-checkout.mjs'
import { priceBRL } from '@/lib/site'
import styles from './compra.module.css'
import ContaAssinatura from './ContaAssinatura'

const api = (process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev').replace(/\/+$/, '')
const moeda = (centavos) => priceBRL(centavos / 100)

export default function CompraPalco({ acervo = false }) {
  const ticket = useRef(null)
  const enviando = useRef(false)
  const [estado, setEstado] = useState('carregando')
  const [plano, setPlano] = useState(acervo ? 'acervo-vitalicio' : 'anual')
  const [precos, setPrecos] = useState(precosPalco)
  const [erro, setErro] = useState('')
  const [conta, setConta] = useState('')

  useEffect(() => {
    ticket.current ||= window.ticketPalco || null
    delete window.ticketPalco
    setEstado(ticket.current ? 'pronto' : 'sem-ticket')

    const controle = new AbortController()
    fetch(`${api}/api/planos`, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controle.signal,
    })
      .then((resposta) => resposta.ok ? resposta.json() : null)
      .then((lista) => {
        const itens = Array.isArray(lista) ? lista : lista?.planos // o Worker responde { planos: [...] }
        if (!Array.isArray(itens) || controle.signal.aborted) return
        const valores = { ...precosPalco }
        for (const item of itens) {
          if (item && Object.hasOwn(valores, item.id) &&
            Number.isSafeInteger(item.preco_centavos) && item.preco_centavos > 0) {
            valores[item.id] = item.preco_centavos
          }
        }
        setPrecos(valores)
      })
      .catch(() => {})
    return () => controle.abort()
  }, [])

  async function pagar(evento) {
    evento.preventDefault()
    const pedido = montarPedidoPalco(ticket.current, plano)
    if (enviando.current || !pedido) return

    enviando.current = true
    setEstado('enviando')
    setErro('')
    try {
      const resposta = await fetch(`${api}/api/assinatura/checkout`, pedido)
      if (resposta.status === 401) {
        ticket.current = null
        setEstado('invalido')
        return
      }
      if (!resposta.ok) throw new Error()
      const { checkout_url } = await resposta.json()
      const destino = destinoMercadoPago(checkout_url)
      if (!destino) throw new Error()
      window.location.assign(destino)
      ticket.current = null
    } catch {
      setEstado('pronto')
      setErro('Não foi possível abrir o pagamento. Tente novamente em instantes.')
    } finally {
      enviando.current = false
    }
  }

  const economia = precos.mensal * 12 - precos.anual

  function entrou(novo, email) {
    ticket.current = novo
    setConta(email || '')
    setEstado('pronto')
  }

  return (
    <div className={styles.cartao}>
    <form onSubmit={pagar} id="pagar-palco" className="flex flex-col gap-5">
      {acervo ? (
        <>
          <p className="figs text-d3 text-ink">{moeda(precos['acervo-vitalicio'])}</p>
          <p className="text-ink-muted">Pagamento único, acesso vitalício.</p>
        </>
      ) : (
        <fieldset disabled={estado === 'enviando'}>
          <legend className="mb-3 text-[17px] font-semibold">Escolha seu plano</legend>
          <div className="grid gap-2.5">
            {['mensal', 'anual'].map((id) => (
              <label key={id} className={styles.plano}>
                <input type="radio" name="plano" value={id}
                  checked={plano === id} onChange={() => setPlano(id)} />
                <span>
                  <span className="block font-semibold">{id === 'mensal' ? 'Mensal' : 'Anual'}</span>
                  <span className="figs font-extrabold">{moeda(precos[id])}</span>
                  <span className="text-sm text-ink-muted"> {id === 'mensal' ? 'por mês' : 'por ano'}</span>
                  {id === 'anual' && economia > 0 && (
                    <span className="mt-1 block text-sm">
                      <strong>Economize {moeda(economia)} no ano.</strong>
                      <span className="block text-ink-muted">12 mensalidades somam {moeda(precos.mensal * 12)}.</span>
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </form>
      {(estado === 'sem-ticket' || estado === 'invalido') && (
        acervo ? (
          <div role="status" className={styles.aviso}>
            <p className="font-bold text-ink">Abra o Palco e clique em Loja de VS.</p>
            <p>Assim, o pagamento fica ligado à sua conta do Palco.</p>
          </div>
        ) : <ContaAssinatura onTicket={entrou} expirou={estado === 'invalido'} />
      )}
      {conta && <p className="text-sm text-[#3d3d3d]">Conta: <strong>{conta}</strong></p>}
      <button form="pagar-palco" type="submit" disabled={estado !== 'pronto'} aria-busy={estado === 'enviando'}
        className={styles.botao}>
        {estado === 'enviando' ? 'Abrindo pagamento…' : acervo ? 'Liberar as 2.000 VS' : 'Continuar para o pagamento'}
      </button>
      <p className="text-center text-sm text-[#4d4d4d]">Pague com Pix ou cartão pelo Mercado Pago.</p>
      {erro && <p role="alert" className={styles.erro}>{erro}</p>}
    </div>
  )
}
