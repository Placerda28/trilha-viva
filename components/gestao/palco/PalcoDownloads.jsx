'use client'

import { useState } from 'react'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto, Vazio } from '../Estados'
import Grafico from '../Grafico'
import Kpi from '../Kpi'
import Segmentos from '../Segmentos'
import { numero } from '../formato'
import { AGRUPAMENTOS, Tabela, usePalco } from './comum'

const NOME_MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const NOME_ORIGEM = { site: 'Site (trilhaviva.org)', direto: 'Link direto' }

// Downloads do instalador do Palco (contados no Worker do Palco desde 07/12/2026).
export default function PalcoDownloads() {
  const [agrupar, setAgrupar] = useState('dia')
  const { dados, erro, carregando, periodo, tentar } = usePalco('downloads', { agrupar })
  return (
    <section>
      <CabecalhoPagina titulo="Downloads do app" texto="Quantas vezes o instalador do Palco foi baixado. Contagem a partir de 07/12/2026." comPeriodo
        acoes={periodo.valido && !erro && dados ? (
          <Segmentos opcoes={AGRUPAMENTOS} valor={agrupar} onEscolher={setAgrupar} rotulo="Agrupar downloads" tamanho="compacto" />
        ) : null} />
      {!periodo.valido ? <p role="alert" className="text-[14px] text-signal-deep">{periodo.erro}</p>
        : erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <Esqueleto /> : (
          <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi rotulo="Downloads no período" valor={numero(dados.total)} />
              <Kpi rotulo="Este mês" valor={numero(dados.meses[0]?.total || 0)} />
            </div>
            <Grafico serie={dados.serie} titulo="Downloads do instalador" formato="numero" unidade="downloads" />
            {!dados.total && <Vazio titulo="Nenhum download neste período" />}
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <section aria-labelledby="dl-origem">
                <h2 id="dl-origem" className="text-[20px] font-semibold text-ink">De onde vieram</h2>
                {!dados.origens.length ? <Vazio titulo="Sem downloads no período" /> : (
                  <Tabela rotulo="Downloads por origem" linhas={dados.origens} chave={(o) => o.origem + o.plataforma}
                    colunas={[{ rotulo: 'Origem', celula: (o) => NOME_ORIGEM[o.origem] || o.origem },
                      { rotulo: 'Sistema', celula: (o) => ({ windows: 'Windows', android: 'Android', mac: 'Mac', ios: 'iPhone/iPad' })[o.plataforma] || o.plataforma },
                      { rotulo: 'Downloads', direita: true, celula: (o) => numero(o.total) }]} />
                )}
              </section>
              <section aria-labelledby="dl-mes">
                <h2 id="dl-mes" className="text-[20px] font-semibold text-ink">Por mês</h2>
                {!dados.meses.length ? <Vazio titulo="Ainda sem downloads" /> : (
                  <Tabela rotulo="Downloads por mês" linhas={dados.meses} chave={(m) => m.mes}
                    colunas={[{ rotulo: 'Mês', celula: (m) => NOME_MES.format(new Date(m.mes + '-15T00:00:00Z')) },
                      { rotulo: 'Downloads', direita: true, celula: (m) => numero(m.total) }]} />
                )}
              </section>
            </div>
          </div>
        )}
    </section>
  )
}
