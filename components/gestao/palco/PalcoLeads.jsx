'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, BaixarPlanilha, Esqueleto, Paginacao, Vazio } from '../Estados'
import { numero } from '../formato'
import { Tabela, classeBotaoPequeno, quando, urlPalco, usePalco } from './comum'

const TEXTOS = {
  3: { titulo: 'Leads do teste de 3 dias', texto: 'Quem fez o teste de 3 dias, com ou sem conta. Ninguém aqui é cliente ainda, a menos que esteja marcado.' },
  7: { titulo: 'Leads do teste de 7 dias', texto: 'Quem fez o teste de 7 dias com o pacote de VS.' },
}

// O Palco grava "+5527999998888": o link vai com 55, a tela mostra (27) 99999-8888.
function Whats({ celular }) {
  const d = String(celular || '').replace(/\D/g, '')
  if (!d) return '—'
  const local = d.startsWith('55') && d.length >= 12 ? d.slice(2) : d
  const texto = local.length === 11 ? `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}` : local
  return <a className="inline-flex min-h-11 items-center underline md:min-h-0" href={'https://wa.me/55' + local} target="_blank" rel="noopener noreferrer">{texto}</a>
}

// Só a lista e a planilha: o envio pelo WhatsApp de vendas (W-API) entra quando ele for ligado.
export default function PalcoLeads({ tipo }) {
  const [busca, setBusca] = useState('')
  const [q, setQ] = useState('')
  const [pagina, setPagina] = useState(1)
  const visao = 'leads' + tipo
  const { dados, erro, carregando, periodo, tentar } = usePalco(visao, { q, pagina })
  const colunas = [
    { rotulo: 'Nome', celula: (l) => l.nome || 'Sem nome' },
    { rotulo: 'E-mail', celula: (l) => <span className="break-all">{l.email}</span> },
    { rotulo: 'WhatsApp', celula: (l) => <Whats celular={l.celular} /> },
    { rotulo: 'Aceita ofertas', celula: (l) => (l.consentimento ? 'Sim' : 'Não') },
    ...(tipo === '3' ? [{ rotulo: 'Forma', celula: (l) => (l.forma === 'app' ? 'App, sem conta' : 'Com conta') }] : []),
    { rotulo: 'Teste', celula: (l) => quando(l.inicio) + ' a ' + quando(l.fim) },
    { rotulo: 'Comprou', celula: (l) => (l.comprou ? 'Sim' + (l.comprou_em ? ', em ' + quando(l.comprou_em) : '') : 'Não') },
  ]
  return (
    <section>
      <CabecalhoPagina titulo={TEXTOS[tipo].titulo} texto={TEXTOS[tipo].texto} comPeriodo
        acoes={periodo.valido && !erro && dados?.total > 0 ? (
          <div className="[&_button]:h-11 [&_button]:!px-3 [&_button]:!py-0 [&_button]:!text-[13px] [&_button]:hover:border-line [&_button]:hover:bg-mist [&_button]:hover:text-ink md:[&_button]:h-8 md:[&_button]:min-h-0">
            <BaixarPlanilha href={urlPalco(visao, periodo, { q, formato: 'csv' })} />
          </div>
        ) : null} />
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(busca); setPagina(1) }}>
        <label className="sr-only" htmlFor={'busca-' + visao}>Buscar por nome, e-mail ou WhatsApp</label>
        <input id={'busca-' + visao} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, e-mail ou WhatsApp"
          className="h-11 min-w-0 rounded border border-line bg-white px-3 text-[15px] md:h-8 md:text-[13px]" maxLength={80} />
        <button className={classeBotaoPequeno}>Buscar</button>
      </form>
      {!periodo.valido ? <p role="alert" className="text-[14px] text-signal-deep">{periodo.erro}</p>
        : erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
          <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
            <p className="figs mt-4 text-[13px] text-ink-muted">{numero(dados.total)} leads · {numero(dados.compraram)} compraram</p>
            {!dados.leads.length ? <Vazio titulo="Nenhum lead neste período" /> : (
              <Tabela colunas={colunas} linhas={dados.leads} chave={(l, i) => l.email + i} rotulo={TEXTOS[tipo].titulo} />
            )}
            <Paginacao pagina={pagina} porPagina={dados.porPagina} total={dados.total} onIr={setPagina} />
          </div>
        )}
    </section>
  )
}
