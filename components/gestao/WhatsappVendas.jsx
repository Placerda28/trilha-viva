'use client'

import { useState } from 'react'
import { CabecalhoPagina } from './Casca'
import { Aviso, Esqueleto, Vazio } from './Estados'
import { useGestao } from './useGestao'

// Caixa do WhatsApp de VENDAS (W-API). O de suporte é a tela WhatsApp Suporte (API da Meta).
// Enquanto WAPI_ATIVO não for "1", a tela mostra o que falta para ligar (docs/PLANO-GESTAO-UNIFICADA.md §7).
const API = '/api/gestao/whatsapp-vendas'
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
const quando = (texto) => hora.format(new Date(String(texto).replace(' ', 'T') + 'Z'))
const telefoneBonito = (t) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t)

function Desligado({ estado }) {
  return (
    <div className="mt-5 max-w-2xl rounded-md border border-line bg-white p-5">
      <h2 className="text-[18px] font-bold">O WhatsApp de vendas ainda está desligado</h2>
      <p className="mt-2 text-[14px] text-ink-muted">Está tudo pronto. Para ligar:</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px]">
        <li>Criar a instância na W-API e conectar o celular do número de vendas pelo QR Code.</li>
        <li>Gravar os segredos no Worker do site: <code>WAPI_INSTANCIA</code>, <code>WAPI_TOKEN</code> e <code>WAPI_WEBHOOK_CHAVE</code> (32 letras ou mais).</li>
        <li>Na W-API, apontar o webhook de mensagens para <code>https://trilhaviva.org/api/whatsapp-wapi?chave=</code> + a mesma chave.</li>
        <li>Trocar <code>WAPI_ATIVO</code> para <code>&quot;1&quot;</code> no <code>wrangler.jsonc</code> e publicar.</li>
      </ol>
      {estado.faltando.length > 0 && <p className="mt-3 text-[13px] text-ink-muted">Ainda faltam: {estado.faltando.join(', ')}.</p>}
    </div>
  )
}

export default function WhatsappVendas() {
  const [tentativa, setTentativa] = useState(0)
  const [telefone, setTelefone] = useState(null)
  const tentar = () => setTentativa((n) => n + 1)
  const { dados, erro } = useGestao(API, tentativa)
  const estado = dados?.estado

  return (
    <section>
      <CabecalhoPagina titulo="WhatsApp Vendas" texto="Conversas do número do funil de vendas (W-API). O suporte fica em WhatsApp Suporte." />
      {erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
        <>
          {!estado.pronto ? <Desligado estado={estado} /> : (
            <p className="text-[13px] text-ink-muted" role="status">
              {estado.conexao?.conectado ? 'Conectado' + (estado.conexao.telefone ? ' · ' + estado.conexao.telefone : '') : 'Ligado, mas o celular não está conectado na W-API.'}
            </p>
          )}
          {dados.conversas.length > 0 && (
            <div className="mt-5 grid gap-4 lg:grid-cols-[320px_1fr]">
              <ul className="divide-y divide-line rounded border border-line bg-white" aria-label="Conversas">
                {dados.conversas.map((c) => (
                  <li key={c.telefone}>
                    <button type="button" onClick={() => setTelefone(c.telefone)} aria-current={telefone === c.telefone}
                      className={'w-full px-4 py-3 text-left ' + (telefone === c.telefone ? 'bg-mist' : '')}>
                      <span className="block font-semibold">{c.nome || telefoneBonito(c.telefone)}{c.nao_lidas > 0 && <span className="ml-2 rounded bg-signal px-1.5 text-[12px] text-white">{c.nao_lidas}</span>}</span>
                      <span className="block truncate text-[13px] text-ink-muted">{c.ultima}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {telefone ? <Conversa key={telefone} telefone={telefone} podeEnviar={estado.pronto} onEnviou={tentar} />
                : <Vazio titulo="Escolha uma conversa" />}
            </div>
          )}
          {estado.pronto && !dados.conversas.length && <Vazio titulo="Nenhuma conversa ainda" />}
        </>
      )}
    </section>
  )
}

function Conversa({ telefone, podeEnviar, onEnviou }) {
  const [tentativa, setTentativa] = useState(0)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState('')
  const { dados, erro } = useGestao(API + '?telefone=' + telefone, tentativa)

  async function enviar(e) {
    e.preventDefault()
    setEnviando(true)
    setFalha('')
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telefone, texto }) }).catch(() => null)
    const r = await res?.json().catch(() => null)
    setEnviando(false)
    if (!r?.ok) return setFalha(r?.erro || 'A conexão caiu. Tente de novo.')
    setTexto('')
    setTentativa((n) => n + 1)
    onEnviou()
  }

  return (
    <div className="rounded border border-line bg-white p-4">
      {erro ? <Aviso erro={erro} onTentar={() => setTentativa((n) => n + 1)} /> : !dados ? <Esqueleto linhas={4} /> : (
        <ol className="max-h-[60vh] space-y-2 overflow-y-auto" aria-label="Mensagens">
          {dados.mensagens.map((m) => (
            <li key={m.id} className={'max-w-[85%] rounded px-3 py-2 text-[14px] ' + (m.direcao === 'saida' ? 'ml-auto bg-mist' : 'border border-line')}>
              <p className="whitespace-pre-wrap break-words">{m.texto}</p>
              <p className="mt-1 text-[11.5px] text-ink-muted">{quando(m.criado_em)}{m.enviado_por ? ' · ' + m.enviado_por : ''}</p>
            </li>
          ))}
        </ol>
      )}
      {podeEnviar && (
        <form onSubmit={enviar} className="mt-4 space-y-2 border-t border-line pt-4">
          <label className="block text-[14px] font-semibold" htmlFor="texto-vendas">Responder</label>
          <textarea id="texto-vendas" rows={3} maxLength={1000} required value={texto} onChange={(e) => setTexto(e.target.value)}
            className="w-full rounded border border-line px-3 py-2 text-[15px]" />
          {falha && <p role="alert" className="text-[14px] text-signal-deep">{falha}</p>}
          <button className="btn-ink min-h-11 disabled:opacity-50" disabled={enviando || !texto.trim()}>{enviando ? 'Enviando…' : 'Enviar'}</button>
        </form>
      )}
    </div>
  )
}
