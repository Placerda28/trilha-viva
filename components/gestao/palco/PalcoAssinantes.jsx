'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Paginacao, Vazio } from '../Estados'
import Segmentos from '../Segmentos'
import { moeda, numero } from '../formato'
import { NOMES_ESTADO, NOMES_PLANO, Tabela, classeBotaoPequeno, diaIso, quando, usePalco } from './comum'

// "Assinantes" = quem chegou a ativar. "Tentativas" = checkout que nunca ativou.
const FILTROS = [
  { id: 'pagantes', rotulo: 'Assinantes' }, { id: 'ativa', rotulo: 'Ativos' }, { id: 'pagamento_recusado', rotulo: 'Pagamento recusado' },
  { id: 'cancelada', rotulo: 'Cancelados' }, { id: 'tentativas', rotulo: 'Tentativas' }, { id: '', rotulo: 'Todos' },
]

export default function PalcoAssinantes() {
  const [estado, setEstado] = useState('pagantes')
  const [busca, setBusca] = useState('')
  const [q, setQ] = useState('')
  const [pagina, setPagina] = useState(1)
  const { dados, erro, carregando, tentar } = usePalco('assinantes', { estado, q, pagina })

  const colunas = [
    { rotulo: 'E-mail', celula: (a) => <span className="break-all">{a.email}</span> },
    { rotulo: 'Plano', celula: (a) => NOMES_PLANO[a.modalidade] || 'Antigo' },
    { rotulo: 'Situação', celula: (a) => NOMES_ESTADO[a.estado] || a.estado },
    { rotulo: 'Assinante desde', celula: (a) => quando(a.ativada_em) },
    { rotulo: 'Próxima cobrança', celula: (a) => (a.estado === 'cancelada' ? 'Cancelada em ' + quando(a.cancelada_em) : quando(a.proxima_cobranca)) },
    ...(dados?.master ? [{ rotulo: 'Total pago', direita: true, celula: (a) => moeda(a.total_pago) }] : []),
    { rotulo: 'Aparelhos', direita: true, celula: (a) => numero(a.aparelhos) + (a.aparelhos_celular ? ` (${numero(a.aparelhos_celular)} celular)` : '') },
    { rotulo: 'Último uso', celula: (a) => diaIso(a.ultimo_uso) },
  ]

  return (
    <section>
      <CabecalhoPagina titulo="Assinantes do Palco" texto="Todas as assinaturas do Palco, da mais recente para a mais antiga." />
      <div className="flex flex-wrap items-center gap-3">
        <Segmentos opcoes={FILTROS} valor={estado} onEscolher={(v) => { setEstado(v); setPagina(1) }} rotulo="Filtrar por situação" tamanho="compacto" />
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQ(busca); setPagina(1) }}>
          <label className="sr-only" htmlFor="busca-assinantes">Buscar por e-mail</label>
          <input id="busca-assinantes" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por e-mail"
            className="h-11 min-w-0 rounded border border-line bg-white px-3 text-[15px] md:h-8 md:text-[13px]" maxLength={80} />
          <button className={classeBotaoPequeno}>Buscar</button>
        </form>
      </div>
      {erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
        <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
          <p className="figs mt-4 text-[13px] text-ink-muted">{numero(dados.total)} assinaturas</p>
          {!dados.assinantes.length ? <Vazio titulo="Nenhuma assinatura encontrada" /> : (
            <Tabela colunas={colunas} linhas={dados.assinantes} chave={(a) => a.referencia} rotulo="Assinantes" />
          )}
          <Paginacao pagina={pagina} porPagina={dados.porPagina} total={dados.total} onIr={setPagina} />
        </div>
      )}
    </section>
  )
}
