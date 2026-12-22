'use client'

import { useEffect, useState } from 'react'
import { numero } from './formato'
import {
  HORA,
  celular,
  combina,
  data,
  diaChave,
  fimDaJanela,
  iniciais,
  naoLida,
  nomeDe,
  quandoCurto,
  ultimaMensagem,
} from './whatsappUtil'
import { Mensagens } from './WhatsappMensagens'
import SugestaoIa from './WhatsappSugestao'
import Compositor from './WhatsappCompositor'

// ---------------------------------------------------- conversas ----
// Organizada como o WhatsApp: a lista de conversas à esquerda e a conversa
// aberta à direita. No celular, a lista ocupa a tela; tocar numa conversa
// abre ela, e a seta volta para a lista.

function Avatar({ c, pequeno }) {
  return (
    <span
      aria-hidden="true"
      className={
        'figs flex shrink-0 items-center justify-center rounded-full bg-mist font-bold text-ink ' +
        (pequeno ? 'h-10 w-10 text-[14px]' : 'h-11 w-11 text-[14.5px]')
      }
    >
      {iniciais(c)}
    </span>
  )
}

function ItemDaLista({ c, ativa, onAbrir }) {
  const ultima = ultimaMensagem(c)
  const nova = !ativa && naoLida(c)
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => onAbrir(c.telefone)}
        aria-current={ativa ? 'true' : undefined}
        className={
          'flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors duration-150 ' +
          (ativa ? 'bg-paper' : 'hover:bg-paper/60')
        }
      >
        <Avatar c={c} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span title={nomeDe(c)} className="truncate font-semibold text-ink">{nomeDe(c)}</span>
            <span className={'figs shrink-0 text-[12px] ' + (nova ? 'font-semibold text-ink' : 'text-ink-muted')}>
              {quandoCurto(data(c.ultima_em))}
            </span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span title={ultima ? (ultima.direcao === 'saida' ? 'Você: ' : '') + ultima.texto : 'Sem mensagens'} className="truncate text-[13.5px] text-ink-muted">
              {ultima ? (ultima.direcao === 'saida' ? 'Você: ' : '') + ultima.texto : 'Sem mensagens'}
            </span>
            {nova && (
              <span className="flex shrink-0 items-center">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-signal" />
                <span className="sr-only">mensagem não lida</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  )
}

function BotaoNaoLida({ onMarcar }) {
  const [estado, setEstado] = useState('')
  return (
    <button
      type="button"
      disabled={estado === 'enviando'}
      onClick={async () => {
        setEstado('enviando')
        if (!(await onMarcar())) setEstado('erro')
      }}
      title="Marcar como não lida"
      className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-2 text-[13px] font-semibold text-ink hover:bg-paper disabled:opacity-60"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 5H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8M3.5 7l8.5 6 4-2.8" />
        <circle cx="19" cy="5" r="3" className="fill-signal" stroke="none" />
      </svg>
      <span role={estado === 'erro' ? 'alert' : undefined} className={estado === 'erro' ? 'text-signal-deep' : 'sr-only lg:not-sr-only'}>
        {estado === 'erro' ? 'Não deu. Tentar de novo' : 'Marcar como não lida'}
      </span>
    </button>
  )
}

function ConversaAberta({ c, configurado, onEnviado, onVoltar, onNaoLida, fonte }) {
  const vendas = fonte === 'vendas'
  const fecha = vendas ? null : fimDaJanela(c)
  const hoje = fecha && diaChave(fecha) === diaChave(new Date())
  const janela = vendas ? 'Texto livre' : c.janela_aberta && fecha
    ? 'Pode responder até ' + (hoje ? '' : quandoCurto(fecha) + ' ') + HORA.format(fecha)
    : 'Janela fechada'
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={onVoltar}
          aria-label="Voltar para as conversas"
          className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-paper md:hidden"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <Avatar c={c} pequeno />
        <div className="min-w-0 flex-1">
          <p title={nomeDe(c)} className="truncate font-semibold text-ink">{nomeDe(c)}</p>
          <p title={celular(c.telefone) + (c.email ? ' · ' + c.email : '')} className="figs truncate text-[12.5px] text-ink-muted">
            {celular(c.telefone)}
            {c.email ? ' · ' + c.email : ''}
          </p>
          <p title={janela} className="figs truncate text-[12px] text-ink-muted sm:hidden">{janela}</p>
        </div>
        <span
          className={
            'figs hidden shrink-0 rounded border px-2 py-1 text-[12px] font-semibold sm:inline-block ' +
            (c.janela_aberta ? 'border-ink text-ink' : 'border-line text-ink-muted')
          }
        >
          {janela}
        </span>
        {c.ultima_entrada_em && <BotaoNaoLida key={c.telefone} onMarcar={onNaoLida} />}
      </div>
      <Mensagens c={c} />
      {/* A W-API ainda não tem gerador de rascunhos; sugestões atuais pertencem à Meta. */}
      {!vendas && <SugestaoIa c={c} onFeito={onEnviado} />}
      <Compositor c={c} configurado={configurado} onEnviado={onEnviado} fonte={fonte} />
    </div>
  )
}

export default function Conversas({ conversas, configurado, onEnviado, fonte = 'suporte', onMarcar }) {
  const [aberta, setAberta] = useState(null)
  const [busca, setBusca] = useState('')

  const termo = busca.trim()
  const filtradas = termo ? conversas.filter((c) => combina(c, termo)) : conversas
  const atual = conversas.find((c) => c.telefone === aberta) || null
  const naoLidas = conversas.filter(naoLida).length

  // Abrir marca como lida; mensagem que chega com a conversa aberta também.
  // Marcar como não lida fecha a conversa; aberta, ela voltaria a ser lida na hora.
  const naoLidaDeNovo = async () => {
    const ok = await onMarcar(aberta, 'marcar_nao_lida')
    if (ok) setAberta((atual) => (atual === aberta ? null : atual))
    return ok
  }
  const porLer = atual?.nao_lidas > 0 || atual?.marcada_nao_lida
  const ultimaEntrada = atual?.ultima_entrada_em
  useEffect(() => {
    if (aberta && porLer) onMarcar(aberta, 'marcar_lida')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, porLer, ultimaEntrada])

  return (
    <div className="mt-5 grid h-[calc(100dvh-9rem-5.5rem-env(safe-area-inset-bottom))] min-h-0 overflow-hidden rounded border border-line bg-white md:h-[calc(100dvh-9.5rem-2.5rem)] md:grid-cols-[minmax(220px,340px)_minmax(0,1fr)]">
      <div className={'min-h-0 min-w-0 flex-col md:flex md:border-r md:border-line ' + (atual ? 'hidden' : 'flex')}>
        <div className="border-b border-line px-3.5 py-3">
          <p className="figs text-[13px] text-ink-muted">
            {numero(conversas.length)} {conversas.length === 1 ? 'conversa' : 'conversas'}
            {naoLidas || fonte === 'vendas' ? ' · ' + numero(naoLidas) + (naoLidas === 1 ? ' não lida' : ' não lidas') : ''}
          </p>
          <label htmlFor="busca-conversa" className="sr-only">
            Buscar conversa
          </label>
          <input
            id="busca-conversa"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome ou número"
            className="mt-2 min-h-11 w-full rounded-full border border-line bg-paper px-4 py-2 text-[14px] focus-visible:rounded-full text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
        </div>
        {filtradas.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13.5px] text-ink-muted">Nenhuma conversa encontrada.</p>
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Conversas">
            {filtradas.map((c) => (
              <ItemDaLista key={c.telefone} c={c} ativa={c.telefone === aberta} onAbrir={setAberta} />
            ))}
          </ul>
        )}
      </div>
      <div className={'min-h-0 min-w-0 ' + (atual ? 'block' : 'hidden md:block')}>
        {atual ? (
          <ConversaAberta c={atual} configurado={configurado} onEnviado={onEnviado} onVoltar={() => setAberta(null)} onNaoLida={naoLidaDeNovo} fonte={fonte} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-paper px-6 text-center">
            <p className="text-[15px] font-semibold text-ink">Escolha uma conversa</p>
            <p className="mt-1 max-w-xs text-[13.5px] text-ink-muted">
              {fonte === 'vendas' ? 'O ponto vermelho marca mensagem que você ainda não abriu. Você pode responder com texto livre, sem limite de 24 h.' : 'O ponto vermelho marca mensagem que você ainda não abriu. Dá para responder até 24 h depois da última mensagem do cliente.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
