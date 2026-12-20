'use client'

import { useEffect, useRef, useState } from 'react'
import { destinoMercadoPago, montarPedidoPalco, precosPalco } from '@/lib/palco-checkout.mjs'
import { COOKIE_ORIGEM, lerCookie, lerCookieOrigem } from '@/lib/rastreio'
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
  const [cupom, setCupom] = useState('')
  const [comCupom, setComCupom] = useState(null) // resposta do Palco: { codigo, plano, preco_centavos, cobrancas }
  const [erroCupom, setErroCupom] = useState('')
  const [conferindo, setConferindo] = useState(false)

  // Confere o cupom no Palco para mostrar o preço. Quem decide o valor cobrado é o checkout do Palco.
  async function aplicarCupom(codigo = cupom, paraPlano = plano) {
    const limpo = codigo.trim()
    if (!limpo) return
    setConferindo(true)
    setErroCupom('')
    try {
      const r = await fetch(`${api}/api/cupom`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: limpo, plano: paraPlano }), credentials: 'omit', referrerPolicy: 'no-referrer',
      })
      const d = await r.json().catch(() => null)
      if (r.ok && d?.codigo) setComCupom(d)
      else {
        setComCupom(null)
        setErroCupom(d?.mensagem || 'Não consegui conferir o cupom agora.')
      }
    } catch {
      setErroCupom('Não consegui conferir o cupom agora.')
    } finally {
      setConferindo(false)
    }
  }

  function trocarPlano(id) {
    setPlano(id)
    if (comCupom) aplicarCupom(comCupom.codigo, id)
  }

  useEffect(() => {
    ticket.current ||= window.ticketPalco || null
    delete window.ticketPalco
    if (ticket.current) contaDoTicket(ticket.current)
    if (ticket.current || acervo) setEstado(ticket.current ? 'pronto' : 'sem-ticket')
    else ticketDaSessao().then((ok) => setEstado(ok ? 'pronto' : 'sem-ticket'))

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
  }, [acervo])

  // Ticket vindo do app: pergunta ao Palco de qual conta ele é, para a pessoa ver onde a assinatura vai cair.
  async function contaDoTicket(t) {
    try {
      const r = await fetch(`${api}/api/assinatura/ticket/conta`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket: t }), credentials: 'omit', referrerPolicy: 'no-referrer',
      })
      const d = r.ok ? await r.json() : null
      if (d?.conta && ticket.current === t) setConta(d.conta)
    } catch {
      /* sem a conta, a compra segue igual */
    }
  }

  // Já entrou no site? O ticket sai da sessão e pula a tela de entrar/criar conta.
  async function ticketDaSessao() {
    try {
      const r = await fetch('/api/palco/ticket', { method: 'POST' })
      const d = r.ok ? await r.json() : null
      if (d?.ok && d.ticket) {
        ticket.current = d.ticket
        setConta(d.email || '')
      }
    } catch {
      /* sem sessão: mostra a tela de entrar */
    }
    return Boolean(ticket.current)
  }

  async function pagar(evento) {
    evento.preventDefault()
    // Digitou e não clicou em Aplicar: vai assim mesmo; o Palco confere e recusa se não valer.
    const origem = lerCookieOrigem(lerCookie(document.cookie, COOKIE_ORIGEM))?.ultimo || null
    const pedido = montarPedidoPalco(ticket.current, plano, comCupom?.plano === plano ? comCupom.codigo : cupom, origem)
    if (enviando.current || !pedido) return

    enviando.current = true
    setEstado('enviando')
    setErro('')
    try {
      const resposta = await fetch(`${api}/api/assinatura/checkout`, pedido)
      if (resposta.status === 401) {
        ticket.current = null
        if (!acervo && await ticketDaSessao()) {
          setEstado('pronto')
          setErro('Toque em continuar de novo.')
        } else setEstado('invalido')
        return
      }
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}))
        if (resposta.status === 400 && String(dados.codigo || '').startsWith('cupom_')) {
          setComCupom(null)
          setErroCupom(dados.mensagem)
        }
        throw new Error([400, 409, 429].includes(resposta.status) ? dados.mensagem : '')
      }
      const { checkout_url } = await resposta.json()
      const destino = destinoMercadoPago(checkout_url)
      if (!destino) throw new Error()
      window.location.assign(destino)
      ticket.current = null
    } catch (e) {
      setEstado('pronto')
      setErro(e?.message || 'Não foi possível abrir o pagamento. Tente novamente em instantes.')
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
                  checked={plano === id} onChange={() => trocarPlano(id)} />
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
      {!acervo && (
        <div className="mt-1">
          <label htmlFor="cupom-palco" className="text-sm font-semibold">Cupom de desconto (opcional)</label>
          <div className="mt-1.5 flex gap-2">
            <input id="cupom-palco" value={cupom} maxLength={40} autoComplete="off" spellCheck={false}
              onChange={(e) => { setCupom(e.target.value.toUpperCase()); setErroCupom('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarCupom() } }}
              className="h-11 min-w-0 flex-1 rounded border border-[#c9c9c9] bg-white px-3 text-[15px] uppercase" />
            <button type="button" onClick={() => aplicarCupom()} disabled={conferindo || !cupom.trim()}
              className="h-11 rounded border border-ink px-4 text-[15px] font-semibold disabled:opacity-50">
              {conferindo ? 'Conferindo…' : 'Aplicar'}
            </button>
          </div>
          {erroCupom && <p role="alert" className="mt-1.5 text-sm text-[#a3001b]">{erroCupom}</p>}
          {comCupom?.plano === plano && (
            <p role="status" className="mt-1.5 text-sm">
              <strong>{comCupom.codigo}:</strong> {moeda(comCupom.preco_centavos)}{' '}
              {plano === 'anual' ? 'por ano' : 'por mês'}
              {comCupom.cobrancas
                ? ` nos ${comCupom.cobrancas === 1 ? (plano === 'anual' ? 'primeiro ano' : 'primeiro mês') : `${comCupom.cobrancas} primeiros ${plano === 'anual' ? 'anos' : 'meses'}`}, depois ${moeda(comCupom.preco_cheio_centavos)}.`
                : ' enquanto a assinatura durar.'}
            </p>
          )}
        </div>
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
      {conta && (
        <p className="text-sm text-[#3d3d3d]">
          Conta: <strong>{conta}</strong>
          {!acervo && estado === 'pronto' && (
            <> · <button type="button" className="underline" onClick={() => { ticket.current = null; setConta(''); setEstado('sem-ticket') }}>Não é você? Trocar</button></>
          )}
        </p>
      )}
      <button form="pagar-palco" type="submit" disabled={estado !== 'pronto'} aria-busy={estado === 'enviando'}
        className={styles.botao}>
        {estado === 'enviando' ? 'Abrindo pagamento…' : acervo ? 'Liberar as 2.000 VS' : 'Continuar para o pagamento'}
      </button>
      <p className="text-center text-sm text-[#4d4d4d]">{acervo ? 'Pague com Pix ou cartão pelo Mercado Pago.' : 'Assinatura no cartão pelo Mercado Pago. Cancele quando quiser.'}</p>
      {erro && <p role="alert" className={styles.erro}>{erro}</p>}
    </div>
  )
}
