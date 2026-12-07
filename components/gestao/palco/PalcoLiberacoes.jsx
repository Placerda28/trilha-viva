'use client'

import { useEffect, useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Vazio } from '../Estados'
import Segmentos from '../Segmentos'
import { useGestao } from '../useGestao'
import { Tabela, classeBotaoPequeno, quando } from './comum'

const PLANOS = [
  { id: 'acervo', rotulo: 'Palco completo (com o acervo)' },
  { id: 'proprias', rotulo: 'Só músicas próprias' },
]
const NOME_PLANO = { acervo: 'Completo', proprias: 'Só próprias' }
const classeCampo = 'h-11 w-full rounded border border-line bg-white px-3 text-[15px] text-ink focus:border-ink focus:outline-none'

export async function postar(url, corpo) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    if (res.status === 404) return { ok: false, erro: 'Sua sessão acabou. Entre de novo para continuar.' }
    const d = await res.json().catch(() => null)
    return d?.ok ? d : { ok: false, campo: d?.campo, erro: d?.erro || 'Não deu certo agora. Tente de novo.' }
  } catch {
    return { ok: false, erro: 'Falha de conexão. Confira a internet e tente de novo.' }
  }
}

function NovaLiberacao({ onFeito }) {
  const [email, setEmail] = useState('')
  const [plano, setPlano] = useState('acervo')
  const [semFim, setSemFim] = useState(false)
  const [dias, setDias] = useState('30')
  const [sugestoes, setSugestoes] = useState([])
  const [msg, setMsg] = useState({ ok: '', erro: '' })
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (email.trim().length < 3) return setSugestoes([])
    const controle = new AbortController()
    const t = setTimeout(() => {
      fetch('/api/gestao/palco/liberacoes?busca=' + encodeURIComponent(email.trim()), { signal: controle.signal, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null)).then((d) => setSugestoes(d?.emails || [])).catch(() => {})
    }, 250)
    return () => { clearTimeout(t); controle.abort() }
  }, [email])

  async function liberar(e) {
    e.preventDefault()
    setEnviando(true)
    setMsg({ ok: '', erro: '' })
    const r = await postar('/api/gestao/palco/liberacoes', { email, plano, dias: semFim ? '' : dias })
    setEnviando(false)
    if (!r.ok) return setMsg({ ok: '', erro: r.erro })
    setMsg({ ok: `Palco liberado para ${email.trim().toLowerCase()}.`, erro: '' })
    setEmail('')
    onFeito()
  }

  return (
    <form onSubmit={liberar} className="max-w-xl space-y-4 rounded border border-line bg-white p-4" noValidate>
      <h2 className="text-[17px] font-semibold">Liberar de graça</h2>
      <div>
        <label htmlFor="lib-email" className="text-[13px] text-ink-muted">E-mail do cliente cadastrado</label>
        <input id="lib-email" type="email" list="lib-sugestoes" value={email} onChange={(e) => setEmail(e.target.value)}
          autoComplete="off" maxLength={254} required className={classeCampo + ' mt-1'} />
        <datalist id="lib-sugestoes">{sugestoes.map((s) => <option key={s} value={s} />)}</datalist>
        <p className="mt-1 text-[12.5px] text-ink-muted">Digite 3 letras para ver os clientes do site e do Palco.</p>
      </div>
      <div>
        <p className="text-[13px] text-ink-muted">Acesso</p>
        <div className="mt-1"><Segmentos opcoes={PLANOS} valor={plano} onEscolher={setPlano} rotulo="Tipo de acesso" tamanho="compacto" /></div>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="lib-dias" className="text-[13px] text-ink-muted">Por quantos dias</label>
          <input id="lib-dias" type="number" min={1} max={3650} value={dias} disabled={semFim}
            onChange={(e) => setDias(e.target.value)} className={classeCampo + ' mt-1 w-32 disabled:opacity-50'} />
        </div>
        <label className="flex h-11 items-center gap-2 text-[14px]">
          <input type="checkbox" checked={semFim} onChange={(e) => setSemFim(e.target.checked)} className="h-4 w-4" />
          Sem fim
        </label>
      </div>
      <button disabled={enviando} className="h-11 rounded bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-60">
        {enviando ? 'Liberando…' : 'Liberar o Palco'}
      </button>
      {msg.erro && <p role="alert" className="text-[13px] text-signal-deep">{msg.erro}</p>}
      {msg.ok && <p role="status" className="text-[13px] text-ink">{msg.ok}</p>}
    </form>
  )
}

export default function PalcoLiberacoes() {
  const [tentativa, setTentativa] = useState(0)
  const { dados, erro } = useGestao('/api/gestao/palco/liberacoes', tentativa)
  const recarregar = () => setTentativa((n) => n + 1)
  const [aviso, setAviso] = useState('')

  async function encerrar(email) {
    if (!window.confirm(`Encerrar a liberação gratuita de ${email}? Assinatura paga e teste grátis continuam.`)) return
    const r = await postar('/api/gestao/palco/liberacoes', { acao: 'revogar', email })
    setAviso(r.ok ? `Liberação de ${email} encerrada.` : r.erro)
    recarregar()
  }

  const colunas = [
    { rotulo: 'E-mail', celula: (l) => <span className="break-all">{l.email}{l.sem_login ? <span className="text-ink-muted"> (ainda não entrou no Palco)</span> : null}</span> },
    { rotulo: 'Acesso', celula: (l) => NOME_PLANO[l.plano] || l.plano },
    { rotulo: 'Liberado em', celula: (l) => quando(l.criado_em) },
    { rotulo: 'Vale até', celula: (l) => (l.valido_ate ? quando(l.valido_ate) : 'Sem fim') },
    { rotulo: 'Situação', celula: (l) => (l.ativa
      ? <button type="button" onClick={() => encerrar(l.email)} className={classeBotaoPequeno}>Encerrar</button>
      : 'Encerrada') },
  ]

  return (
    <section>
      <CabecalhoPagina titulo="Liberações do Palco"
        texto="Dê o Palco de graça a um cliente cadastrado, por alguns dias ou sem fim. Não mexe em assinatura paga." />
      <NovaLiberacao onFeito={recarregar} />
      {aviso && <p role="status" className="mt-4 text-[13px]">{aviso}</p>}
      <h2 className="mt-8 text-[17px] font-semibold">Liberações feitas</h2>
      {erro ? <Aviso erro={erro} onTentar={recarregar} /> : !dados ? <Esqueleto /> : !dados.liberacoes.length
        ? <Vazio titulo="Nenhuma liberação ainda" />
        : <Tabela colunas={colunas} linhas={dados.liberacoes} chave={(l, i) => l.email + i} rotulo="Liberações" />}
    </section>
  )
}
