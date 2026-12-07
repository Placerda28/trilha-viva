'use client'

import { useState } from 'react'
import Image from 'next/image'
import { CabecalhoPagina } from './Casca'
import { Aviso, Esqueleto, Vazio } from './Estados'
import { useGestao } from './useGestao'

const API = '/api/gestao/palco'
const campo = 'w-full rounded border border-line bg-white px-3 py-2.5 text-[15px] text-ink'
const botao = 'btn-quiet min-h-[44px] disabled:opacity-50'
const horario = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
})

async function postar(url, corpo) {
  try {
    const res = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
    })
    const dados = await res.json().catch(() => null)
    if (res.ok && dados?.ok) return dados
    return {
      status: res.status, emailEnviado: dados?.emailEnviado,
      erro: res.status === 404 ? 'sessao' : dados?.erro || 'Não consegui concluir o pedido.',
    }
  } catch {
    return { erro: 'A conexão caiu. Confira o relato antes de tentar novamente.' }
  }
}

export function ConfirmarSenha({ mensagem, onConfirmar }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function confirmar(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const senha = new FormData(formulario).get('senha')
    setEnviando(true)
    setErro('')
    formulario.reset()
    const resultado = await postar(API + '/sessao', { senha })
    setEnviando(false)
    if (resultado.erro) setErro(resultado.erro)
    else onConfirmar()
  }

  return (
    <form onSubmit={confirmar} className="mt-5 max-w-md space-y-3 rounded border border-line bg-white p-4">
      <p className="text-ink-muted">{mensagem}</p>
      <label className="block">
        Senha da Gestão
        <input className={campo + ' mt-1'} name="senha" type="password" autoComplete="current-password" required maxLength={1024} />
      </label>
      <button className={botao} disabled={enviando}>{enviando ? 'Confirmando…' : 'Confirmar senha'}</button>
      {erro && <Aviso erro={erro} onTentar={() => setErro('')} />}
    </form>
  )
}

export default function Palco() {
  const [status, setStatus] = useState('novo')
  const [cursores, setCursores] = useState([''])
  const [id, setId] = useState(null)
  const [tentativa, setTentativa] = useState(0)
  const [mensagem, setMensagem] = useState('')
  const tentar = () => setTentativa((n) => n + 1)
  const busca = new URLSearchParams({ status, cursor: cursores.at(-1) })
  const lista = useGestao(id === null ? API + '?' + busca : null, tentativa)

  function selecionarFiltro(novoStatus) {
    setStatus(novoStatus)
    setCursores([''])
    setMensagem('')
  }

  function concluir() {
    setId(null)
    setCursores([''])
    setMensagem('Resposta enviada por e-mail e registrada no Palco.')
    tentar()
  }

  return (
    <section aria-label="Relatos do Palco">
      <CabecalhoPagina titulo="Suporte do Palco" texto="Relatos de problema enviados pelo aplicativo. Datas no horário de Brasília." />
      {id !== null ? (
        <Detalhe key={id} id={id} onVoltar={() => setId(null)} onConcluir={concluir} />
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-3" aria-label="Filtrar relatos">
            {[['novo', 'Novos'], ['respondido', 'Respondidos']].map(([valor, rotulo]) => (
              <button key={valor} type="button" aria-pressed={status === valor}
                className={status === valor ? 'btn-ink min-h-[44px]' : botao}
                onClick={() => selecionarFiltro(valor)}>{rotulo}</button>
            ))}
          </div>
          {mensagem && <p role="status" className="mt-4 text-ink">{mensagem}</p>}
          {lista.statusErro === 401 ? <ConfirmarSenha mensagem={lista.erro} onConfirmar={tentar} />
            : lista.erro ? <Aviso erro={lista.erro} onTentar={tentar} />
            : lista.carregando ? <Esqueleto linhas={5} />
            : lista.dados?.relatos.length ? (
              <div className="mt-5 overflow-x-auto rounded border border-line bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-mist text-ink">
                    <tr>{['Data', 'E-mail', 'Versão', 'Resumo'].map((coluna) => <th key={coluna} scope="col" className="px-4 py-3">{coluna}</th>)}</tr>
                  </thead>
                  <tbody>
                    {lista.dados.relatos.map((relato) => (
                      <tr key={relato.id} className="border-t border-line">
                        <td className="whitespace-nowrap px-4 py-3">{horario.format(relato.criado_em * 1000)}</td>
                        <td className="break-all px-4 py-3">{relato.email || 'Sem e-mail'}</td>
                        <td className="px-4 py-3">{relato.versao || '—'}</td>
                        <td className="min-w-48 break-words px-4 py-3">
                          <button type="button" className="min-h-[44px] text-left underline" onClick={() => setId(relato.id)}>
                            {relato.resumo || 'Abrir relato'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Vazio titulo={status === 'novo' ? 'Nenhum relato novo' : 'Nenhum relato respondido'} />}
          {!lista.carregando && !lista.erro && (cursores.length > 1 || lista.dados?.proximo_cursor) && (
            <nav aria-label="Páginas de relatos" className="mt-4 flex gap-3">
              <button className={botao} disabled={cursores.length === 1}
                onClick={() => setCursores(cursores.slice(0, -1))}>Anterior</button>
              <button className={botao} disabled={!lista.dados?.proximo_cursor}
                onClick={() => setCursores([...cursores, lista.dados.proximo_cursor])}>Próxima</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

function Detalhe({ id, onVoltar, onConcluir }) {
  const [tentativa, setTentativa] = useState(0)
  const [resposta, setResposta] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [falha, setFalha] = useState(null)
  const [textoEnviado, setTextoEnviado] = useState(null)
  const { dados, erro, carregando, statusErro } = useGestao(API + '?' + new URLSearchParams({ id }), tentativa)
  const relato = dados?.relato
  const tentar = () => setTentativa((n) => n + 1)

  async function responder(evento) {
    evento.preventDefault()
    setEnviando(true)
    setFalha(null)
    const resultado = await postar(API, { id, resposta })
    setEnviando(false)
    if (resultado.ok) return onConcluir()
    if (resultado.emailEnviado) setTextoEnviado(resposta)
    setFalha(resultado)
  }

  return (
    <div className="mt-5 space-y-4">
      <button type="button" className={botao} disabled={enviando} onClick={onVoltar}>Voltar aos relatos</button>
      {statusErro === 401 || falha?.status === 401 ? (
        <ConfirmarSenha mensagem={falha?.erro || erro} onConfirmar={() => { setFalha(null); tentar() }} />
      ) : erro ? <Aviso erro={erro} onTentar={tentar} />
        : !relato ? <Esqueleto linhas={4} />
        : (
          <article className="space-y-4 rounded border border-line bg-white p-4">
            <header>
              <h2 className="text-lg font-semibold">{relato.resumo || 'Relato do Palco'}</h2>
              <p className="break-words text-sm text-ink-muted">
                {horario.format(relato.criado_em * 1000)} · {relato.email || 'Sem e-mail'} · Versão {relato.versao || '—'}
              </p>
            </header>
            <p className="whitespace-pre-wrap break-words">{relato.texto}</p>
            {relato.anexos?.length > 0 && (
              <div>
                <h3 className="font-semibold">Anexos</h3>
                <ul className="mt-2 flex flex-wrap gap-3"><Anexos anexos={relato.anexos} /></ul>
                <button type="button" className={botao + ' mt-3'} onClick={tentar} disabled={carregando || enviando}>Renovar links dos anexos</button>
              </div>
            )}
            {relato.status === 'respondido' ? (
              <div className="border-t border-line pt-4">
                <h3 className="font-semibold">Resposta enviada</h3>
                <p className="whitespace-pre-wrap break-words">{relato.resposta}</p>
              </div>
            ) : (
              <form onSubmit={responder} className="space-y-3 border-t border-line pt-4">
                <label className="block font-semibold">
                  Resposta por e-mail
                  <textarea className={campo + ' mt-1 font-normal'} rows={6} value={resposta}
                    onChange={(evento) => setResposta(evento.target.value)} maxLength={8000}
                    disabled={!relato.email || enviando} readOnly={textoEnviado !== null} required />
                </label>
                {!relato.email && <p role="status">Este relato não tem e-mail para resposta.</p>}
                {falha?.erro === 'sessao' ? <Aviso erro="sessao" /> : falha && <p role="alert" className="text-signal-deep">{falha.erro}</p>}
                <button className="btn-ink min-h-[44px] disabled:opacity-50" disabled={!relato.email || !resposta.trim() || enviando || carregando}>
                  {enviando ? 'Enviando…' : 'Responder'}
                </button>
              </form>
            )}
          </article>
        )}
    </div>
  )
}

function Anexos({ anexos }) {
  return anexos.filter(({ url }) => typeof url === 'string' && /^https:\/\//i.test(url)).map(({ nome, url }) => (
    <li key={nome}>
      <a href={url} className="inline-flex min-h-[44px] flex-col justify-center gap-1 underline"
        target="_blank" rel="noopener noreferrer">
        {/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(nome) && (
          <Image src={url} alt="" width={112} height={80} unoptimized referrerPolicy="no-referrer"
            className="h-20 w-28 rounded border border-line object-cover" />
        )}
        {nome}
      </a>
    </li>
  ))
}
