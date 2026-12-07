'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Vazio } from '../Estados'
import Grafico from '../Grafico'
import Kpi from '../Kpi'
import Segmentos from '../Segmentos'
import { numero } from '../formato'
import { AGRUPAMENTOS, NOMES_PLANO, Tabela, diaIso, usePalco } from './comum'

// Uso do app: músicas do acervo tocadas por dia e assinantes ativos parados (risco de cancelar).
export default function PalcoUso() {
  const [agrupar, setAgrupar] = useState('dia')
  const { dados, erro, carregando, periodo, tentar } = usePalco('uso', { agrupar })
  return (
    <section>
      <CabecalhoPagina titulo="Uso do Palco" texto="Músicas do acervo abertas no aplicativo e quem está sem usar." comPeriodo
        acoes={periodo.valido && !erro && dados ? (
          <Segmentos opcoes={AGRUPAMENTOS} valor={agrupar} onEscolher={setAgrupar} rotulo="Agrupar uso" tamanho="compacto" />
        ) : null} />
      {!periodo.valido ? <p role="alert" className="text-[14px] text-signal-deep">{periodo.erro}</p>
        : erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
          <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi rotulo="Músicas abertas no período" valor={numero(dados.musicas)} />
              <Kpi rotulo="Assinantes parados" valor={numero(dados.parados.length)} detalhe="Ativos, sem uso há 7 dias ou mais" />
            </div>
            <Grafico serie={dados.serie} titulo="Músicas abertas por dia" formato="numero" unidade="músicas" />
            <section className="mt-6" aria-labelledby="parados">
              <h2 id="parados" className="text-[20px] font-semibold text-ink">Assinantes parados</h2>
              <p className="mt-1 text-[13px] text-ink-muted">Bom momento para um contato antes que cancelem.</p>
              {!dados.parados.length ? <Vazio titulo="Ninguém parado" texto="Todos os assinantes ativos usaram o Palco nos últimos 7 dias." /> : (
                <Tabela rotulo="Assinantes parados" linhas={dados.parados} chave={(p) => p.email}
                  colunas={[{ rotulo: 'E-mail', celula: (p) => <span className="break-all">{p.email}</span> },
                    { rotulo: 'Plano', celula: (p) => NOMES_PLANO[p.modalidade] || 'Antigo' },
                    { rotulo: 'Último uso', celula: (p) => (p.ultimo_uso ? diaIso(p.ultimo_uso) : 'Nunca usou') }]} />
              )}
            </section>
          </div>
        )}
    </section>
  )
}
