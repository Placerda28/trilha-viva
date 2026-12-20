'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Paginacao, Vazio } from '../Estados'
import { moeda, numero } from '../formato'
import { NOMES_PLANO, Tabela, quando, usePalco } from './comum'

const STATUS = { approved: 'Aprovada', refunded: 'Estornada', charged_back: 'Contestada', rejected: 'Recusada', pending: 'Pendente', in_process: 'Em análise', cancelled: 'Cancelada' }

// Só o master chega aqui: a rota devolve 403 para o membro.
export default function PalcoCobrancas() {
  const [pagina, setPagina] = useState(1)
  const { dados, erro, carregando, periodo, tentar } = usePalco('cobrancas', { pagina })
  const colunas = [
    { rotulo: 'Data', celula: (c) => quando(c.em, true) },
    { rotulo: 'Cliente', celula: (c) => <span className="break-all">{c.email || '—'}</span> },
    { rotulo: 'Produto', celula: (c) => (c.tipo === 'vitalicio' ? 'Acervo Vitalício' : c.tipo === 'assinatura' ? 'Assinatura ' + (NOMES_PLANO[c.modalidade] || '').toLowerCase() : 'Outro') },
    { rotulo: 'Situação', celula: (c) => STATUS[c.status] || c.status },
    { rotulo: 'Valor', direita: true, celula: (c) => moeda(c.valor_centavos) },
    { rotulo: 'Líquido', direita: true, celula: (c) => (c.liquido_centavos === null ? '—' : moeda(c.liquido_centavos)) },
    { rotulo: 'Taxa do MP', direita: true, celula: (c) => (c.liquido_centavos === null ? '—' : moeda(c.valor_centavos - c.liquido_centavos)) },
  ]
  return (
    <section>
      <CabecalhoPagina titulo="Cobranças do Palco" texto="Cada pagamento do Mercado Pago no período: assinaturas e Acervo Vitalício." comPeriodo />
      {!periodo.valido ? <p role="alert" className="text-[14px] text-signal-deep">{periodo.erro}</p>
        : erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
          <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
            <p className="figs text-[13px] text-ink-muted">{numero(dados.total)} cobranças</p>
            {!dados.cobrancas.length ? <Vazio titulo="Nenhuma cobrança neste período" /> : (
              <Tabela colunas={colunas} linhas={dados.cobrancas} chave={(c) => c.pagamento_id} rotulo="Cobranças" />
            )}
            <Paginacao pagina={pagina} porPagina={dados.porPagina} total={dados.total} onIr={setPagina} />
          </div>
        )}
    </section>
  )
}
