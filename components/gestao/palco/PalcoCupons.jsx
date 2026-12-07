'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Vazio } from '../Estados'
import Segmentos from '../Segmentos'
import { hojeBrasilia, moeda, numero, somarDias } from '../formato'
import { useGestao } from '../useGestao'
import { Tabela, classeBotaoPequeno, quando } from './comum'
import { postar } from './PalcoLiberacoes'

const TIPOS = [{ id: 'percentual', rotulo: '% de desconto' }, { id: 'valor', rotulo: 'R$ de desconto' }]
const classeCampo = 'h-11 w-full rounded border bg-white px-3 text-[15px] text-ink focus:border-ink focus:outline-none '
const formVazio = () => ({ codigo: '', tipo: 'percentual', valor: '', mensal: true, anual: false, todas: false,
  cobrancas: '6', valido_ate: somarDias(hojeBrasilia(), 30), limite_usos: '50' })

export function descreverCupom(c) {
  const desconto = c.tipo === 'percentual' ? `${c.valor}%` : moeda(c.valor)
  const planos = c.planos.split(',').map((p) => (p === 'anual' ? 'anual' : 'mensal')).join(' e ')
  const unidade = c.planos === 'anual' ? ['ano', 'anos'] : c.planos === 'mensal' ? ['mês', 'meses'] : ['cobrança', 'cobranças']
  const tempo = c.cobrancas === null ? 'em todas as cobranças'
    : `nos ${c.cobrancas === 1 ? `primeiro ${unidade[0]}` : `${c.cobrancas} primeiros ${unidade[1]}`}`
  return `${desconto} no plano ${planos}, ${tempo}`
}

function NovoCupom({ onFeito }) {
  const [f, setF] = useState(formVazio)
  const [erro, setErro] = useState({ campo: '', msg: '' })
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)
  const mudar = (nome) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setF((x) => ({ ...x, [nome]: nome === 'codigo' ? v.toUpperCase().replace(/[^A-Z0-9_-]/g, '') : v }))
    setOk('')
  }
  const planos = [f.mensal && 'mensal', f.anual && 'anual'].filter(Boolean)
  const borda = (nome) => (erro.campo === nome ? 'border-signal-deep' : 'border-line')

  async function criar(e) {
    e.preventDefault()
    setEnviando(true)
    setErro({ campo: '', msg: '' })
    const r = await postar('/api/gestao/palco/cupons', {
      codigo: f.codigo, tipo: f.tipo, valor: f.valor, planos, cobrancas: f.todas ? '' : f.cobrancas,
      valido_ate: f.valido_ate, limite_usos: f.limite_usos,
    })
    setEnviando(false)
    if (!r.ok) return setErro({ campo: r.campo || '', msg: r.erro })
    setOk(`Cupom ${r.cupom.codigo} criado: ${descreverCupom(r.cupom)}.`)
    setF(formVazio())
    onFeito()
  }

  const unidade = planos.length === 1 && planos[0] === 'anual' ? 'anos' : planos.length === 1 ? 'meses' : 'cobranças'
  return (
    <form onSubmit={criar} className="max-w-2xl space-y-4 rounded border border-line bg-white p-4" noValidate>
      <h2 className="text-[17px] font-semibold">Novo cupom</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pc-codigo" className="text-[13px] text-ink-muted">Código</label>
          <input id="pc-codigo" value={f.codigo} onChange={mudar('codigo')} maxLength={40} placeholder="Ex.: PALCO10"
            autoComplete="off" className={classeCampo + borda('codigo') + ' mt-1 font-semibold'} />
        </div>
        <div>
          <p className="text-[13px] text-ink-muted">Desconto</p>
          <div className="mt-1 space-y-2">
            <Segmentos opcoes={TIPOS} valor={f.tipo} onEscolher={(id) => setF((x) => ({ ...x, tipo: id, valor: '' }))} rotulo="Tipo de desconto" tamanho="compacto" />
            <input aria-label={f.tipo === 'percentual' ? 'Porcentagem' : 'Valor em reais'} inputMode="decimal" value={f.valor}
              onChange={mudar('valor')} placeholder={f.tipo === 'percentual' ? 'Ex.: 10 (%)' : 'Ex.: 5,00 (R$)'}
              className={classeCampo + borda('valor')} />
          </div>
        </div>
        <fieldset>
          <legend className="text-[13px] text-ink-muted">Vale para o plano</legend>
          <label className="mt-2 flex items-center gap-2 text-[14px]"><input type="checkbox" checked={f.mensal} onChange={mudar('mensal')} className="h-4 w-4" /> Mensal</label>
          <label className="mt-1 flex items-center gap-2 text-[14px]"><input type="checkbox" checked={f.anual} onChange={mudar('anual')} className="h-4 w-4" /> Anual</label>
        </fieldset>
        <div>
          <label htmlFor="pc-cobrancas" className="text-[13px] text-ink-muted">Desconto dura quantos {unidade}</label>
          <input id="pc-cobrancas" type="number" min={1} max={120} value={f.cobrancas} disabled={f.todas} onChange={mudar('cobrancas')}
            className={classeCampo + borda('cobrancas') + ' mt-1 w-32 disabled:opacity-50'} />
          <label className="mt-2 flex items-center gap-2 text-[14px]"><input type="checkbox" checked={f.todas} onChange={mudar('todas')} className="h-4 w-4" /> Enquanto durar a assinatura</label>
          <p className="mt-1 text-[12.5px] text-ink-muted">Depois disso, a cobrança volta ao preço normal sozinha.</p>
        </div>
        <div>
          <label htmlFor="pc-validade" className="text-[13px] text-ink-muted">Dá para usar até (inclusive)</label>
          <input id="pc-validade" type="date" value={f.valido_ate} min={hojeBrasilia()} onChange={mudar('valido_ate')}
            className={classeCampo + borda('valido_ate') + ' mt-1'} />
        </div>
        <div>
          <label htmlFor="pc-limite" className="text-[13px] text-ink-muted">Limite de assinaturas com o cupom</label>
          <input id="pc-limite" type="number" min={1} value={f.limite_usos} onChange={mudar('limite_usos')}
            className={classeCampo + borda('limite_usos') + ' mt-1 w-32'} />
        </div>
      </div>
      <p className="text-[12.5px] text-ink-muted">O preço nunca fica abaixo de R$ 1,00. Não vale para o Acervo Vitalício.</p>
      <button disabled={enviando} className="h-11 rounded bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-60">
        {enviando ? 'Criando…' : 'Criar cupom'}
      </button>
      {erro.msg && <p role="alert" className="text-[13px] text-signal-deep">{erro.msg}</p>}
      {ok && <p role="status" className="text-[13px] text-ink">{ok}</p>}
    </form>
  )
}

export default function PalcoCupons() {
  const [tentativa, setTentativa] = useState(0)
  const { dados, erro } = useGestao('/api/gestao/palco/cupons', tentativa)
  const recarregar = () => setTentativa((n) => n + 1)
  const [aviso, setAviso] = useState('')
  const agora = Date.now() / 1000

  async function desativar(c) {
    if (!window.confirm(`Desativar o cupom ${c.codigo}? Quem já assinou com ele continua com o desconto combinado.`)) return
    const r = await postar('/api/gestao/palco/cupons', { acao: 'desativar', id: c.id })
    setAviso(r.ok ? `Cupom ${c.codigo} desativado.` : r.erro)
    recarregar()
  }

  const situacao = (c) => (!c.ativo ? 'Desativado' : c.valido_ate < agora ? 'Vencido' : c.usos >= c.limite_usos ? 'Esgotado' : 'Ativo')
  const colunas = [
    { rotulo: 'Código', celula: (c) => <strong>{c.codigo}</strong> },
    { rotulo: 'Desconto', celula: (c) => descreverCupom(c) },
    { rotulo: 'Usa até', celula: (c) => quando(c.valido_ate) },
    { rotulo: 'Assinaturas', direita: true, celula: (c) => `${numero(c.pagos)} de ${numero(c.limite_usos)}` },
    { rotulo: 'Situação', celula: (c) => (situacao(c) === 'Ativo'
      ? <span className="flex items-center gap-2">Ativo <button type="button" onClick={() => desativar(c)} className={classeBotaoPequeno}>Desativar</button></span>
      : situacao(c)) },
  ]

  return (
    <section>
      <CabecalhoPagina titulo="Cupons do Palco"
        texto="Desconto nas assinaturas mensal e anual, por quantos meses ou anos você escolher. O cliente digita o código na página de assinar." />
      <NovoCupom onFeito={recarregar} />
      {aviso && <p role="status" className="mt-4 text-[13px]">{aviso}</p>}
      <h2 className="mt-8 text-[17px] font-semibold">Cupons criados</h2>
      {erro ? <Aviso erro={erro} onTentar={recarregar} /> : !dados ? <Esqueleto /> : !dados.cupons.length
        ? <Vazio titulo="Nenhum cupom do Palco ainda" />
        : <Tabela colunas={colunas} linhas={dados.cupons} chave={(c) => c.id} rotulo="Cupons do Palco" />}
    </section>
  )
}
