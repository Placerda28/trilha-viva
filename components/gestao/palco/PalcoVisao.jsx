'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CabecalhoPagina } from '../Casca'
import { Aviso, Esqueleto } from '../Estados'
import Grafico from '../Grafico'
import Kpi from '../Kpi'
import Segmentos from '../Segmentos'
import { moeda, numero } from '../formato'
import { AGRUPAMENTOS, classeBotaoPequeno, Tabela, usePalco } from './comum'

// Visão do Palco: assinatura (MRR, ativos, churn, tempo médio, LTV), dinheiro do período,
// funil dos testes de 3 e 7 dias e downloads do app. Sem valores para o membro da equipe.
export default function PalcoVisao() {
  const [agrupar, setAgrupar] = useState('dia')
  const [ate, setAte] = useState('')
  const { dados, erro, carregando, periodo, tentar } = usePalco('resumo', { agrupar, previsao_ate: ate })
  const consulta = periodo.valido ? `?de=${periodo.de}&ate=${periodo.ate}` : ''

  return (
    <section>
      <CabecalhoPagina titulo="Palco" texto="Assinaturas, testes grátis e downloads do aplicativo. Datas no horário de Brasília." comPeriodo
        acoes={periodo.valido && !erro && dados ? (
          <Segmentos opcoes={AGRUPAMENTOS} valor={agrupar} onEscolher={setAgrupar} rotulo="Agrupar os gráficos" tamanho="compacto" />
        ) : null} />
      {!periodo.valido ? <p role="alert" className="text-[14px] text-signal-deep">{periodo.erro}</p>
        : erro ? <Aviso erro={erro} onTentar={tentar} />
        : !dados ? <Esqueleto /> : (
          <div aria-busy={carregando} className={carregando ? 'opacity-60' : ''}>
            <section aria-label="Assinaturas vendidas" className="mb-4 grid grid-cols-3 gap-2 rounded-md border border-line bg-paper p-3 sm:gap-4 sm:p-5">
              {[['hoje', 'Hoje'], ['ontem', 'Ontem'], ['mes', 'Este mês']].map(([chave, rotulo]) => (
                <div key={chave} className="min-w-0 border-r border-line last:border-0">
                  <p className="text-[12px] text-ink-muted sm:text-[14px]">{rotulo}</p>
                  {['mensal', 'anual'].map((plano) => {
                    const venda = dados.vendas_agora[chave][plano]
                    return <div key={plano} className="figs mt-1 break-words">
                      <p className="text-[12px] font-bold text-ink sm:text-[15px]">{plano === 'mensal' ? 'Mensal' : 'Anual'} · {numero(venda.n)}</p>
                      {dados.master && <p className="text-[11px] text-ink-muted sm:text-[13px]">{moeda(venda.centavos)}</p>}
                    </div>
                  })}
                  {(() => {
                    const { mensal: m, anual: an } = dados.vendas_agora[chave]
                    return <div className="figs mt-1.5 border-t border-line pt-1.5">
                      <p className="text-[12px] font-bold text-ink sm:text-[15px]">Total · {numero(m.n + an.n)}</p>
                      {dados.master && <p className="text-[11px] font-semibold text-ink sm:text-[13px]">{moeda((m.centavos || 0) + (an.centavos || 0))}</p>}
                    </div>
                  })()}
                </div>
              ))}
            </section>
            <h2 className="sr-only">Assinantes</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {dados.master && <Kpi rotulo="Receita recorrente (MRR)" valor={moeda(dados.mrr)} detalhe={'Média por assinante: ' + moeda(dados.arpu)} />}
              <Kpi rotulo="Assinantes ativos" valor={numero(dados.assinantes.ativos)}
                detalhe={`${numero(dados.assinantes.mensais)} mensais · ${numero(dados.assinantes.anuais)} anuais · ${numero(dados.assinantes.celular)} no celular`} />
              <Kpi rotulo="Acervo Vitalício" valor={numero(dados.assinantes.vitalicios)} detalhe="Compras pagas, sem estorno" />
              <Kpi rotulo="Tempo médio de assinatura" valor={dados.movimento.dias_medios === null ? '—' : numero(dados.movimento.dias_medios) + ' dias'} detalhe="Da ativação ao cancelamento (ou hoje)" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi rotulo="Novos assinantes" valor={numero(dados.movimento.novos)} detalhe="Ativados no período" />
              <Kpi rotulo="Cancelamentos" valor={numero(dados.movimento.cancelados)} detalhe={'Churn: ' + dados.movimento.churn.toLocaleString('pt-BR') + '%'} />
              {dados.master && <Kpi rotulo="Valor por cliente (LTV)" valor={moeda(dados.ltv)} detalhe="Líquido das assinaturas, todo o histórico" />}
              <Kpi rotulo="Downloads do app" valor={numero(dados.downloads)} detalhe={<>{numero(dados.downloads_celular)} no celular · <Link href={'/gestao/palco/downloads' + consulta} prefetch={false} className="underline">Ver por dia e mês</Link></>} />
            </div>

            {dados.master && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <Kpi rotulo={'A receber até ' + dados.previsao.ate.slice(5).split('-').reverse().join('/')}
                    valor={moeda(dados.previsao.centavos)}
                    detalhe={<>{numero(dados.previsao.renovacoes)} renovações
                      <input type="date" aria-label="Data limite da previsão" value={ate || dados.previsao.ate}
                        onChange={(e) => setAte(e.target.value)} className="mt-1 block w-full min-w-0 rounded-md border border-line bg-white p-1 text-[12px]" />
                    </>} />
                </div>
                <h2 className="mt-8 text-[20px] font-semibold text-ink">Dinheiro no período</h2>
                <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <Kpi rotulo="Receita bruta" valor={moeda(dados.financeiro.receita)} detalhe={numero(dados.financeiro.cobrancas) + ' cobranças aprovadas'} />
                  <Kpi rotulo="Taxas do Mercado Pago" valor={moeda(dados.financeiro.taxas)} />
                  <Kpi rotulo="Estornos" valor={moeda(dados.financeiro.estornos)} />
                  <Kpi rotulo="Receita líquida" valor={moeda(dados.financeiro.lucro)} detalhe="Receita − taxas do MP − estornos" />
                </div>
                <Grafico serie={dados.serie_receita} titulo="Receita do Palco" />
              </>
            )}

            <h2 className="mt-8 text-[20px] font-semibold text-ink">Testes grátis</h2>
            <p className="mt-1 text-[13px] text-ink-muted">Testes que começaram no período e quantos assinaram após o início do teste.</p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {[['3', 'Teste de 3 dias', 'Com ou sem conta'], ['7', 'Teste de 7 dias', 'Com o pacote de VS']].map(([tipo, titulo, sub]) => {
                const t = dados.testes[tipo]
                return (
                  <div key={tipo} className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <p className="text-[13.5px] text-ink-muted">{titulo} · {sub}</p>
                    <p className="figs mt-1.5 text-[24px] font-bold leading-none tracking-[-0.02em] text-ink sm:text-[28px]">{t.conversao.toLocaleString('pt-BR')}%</p>
                    <p className="figs mt-3 text-[13px] text-ink-muted">{numero(t.compraram)} assinaram de {numero(t.iniciados)} que testaram · {numero(t.celular)} no celular</p>
                    <Link href={`/gestao/palco/leads-${tipo}-dias${consulta}`} prefetch={false} className={'mt-3 ' + classeBotaoPequeno}>Ver os leads</Link>
                  </div>
                )
              })}
            </div>

            <h2 className="mt-8 text-[20px] font-semibold text-ink">De onde vêm as assinaturas</h2>
            <p className="mt-1 text-[13px] text-ink-muted">Assinaturas ativadas no período, pela origem e pelo criativo do anúncio. Gravado desde 20/12/2026.</p>
            {!dados.origens?.length ? <p className="mt-3 text-[13.5px] text-ink-muted">Nenhuma assinatura ativada no período.</p> : (
              <Tabela rotulo="Assinaturas por origem" linhas={dados.origens} chave={(o, i) => i}
                colunas={[{ rotulo: 'Origem', celula: (o) => o.fonte },
                  { rotulo: 'Criativo', celula: (o) => o.criativo || '—' },
                  { rotulo: 'Assinaturas', direita: true, celula: (o) => numero(o.assinaturas) }]} />
            )}

            <Grafico serie={dados.serie_novos} titulo="Novos assinantes" formato="numero" unidade="assinantes" />
            <Grafico serie={dados.serie_downloads} titulo="Downloads do app" formato="numero" unidade="downloads" />
          </div>
        )}
    </section>
  )
}
