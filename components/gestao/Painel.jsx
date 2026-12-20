'use client'

import Link from 'next/link'
import Atividade, { itensDaAtividade } from './Atividade'
import Avisos, { avisosDaApi } from './Avisos'
import BarrasHorizontais from './BarrasHorizontais'
import { CabecalhoPagina } from './Casca'
import { useDetalhe } from './DetalheCliente'
import Grafico from './Grafico'
import Funil3D from './Funil3D'
import Kpi, { variacao } from './Kpi'
import { serieDeTicket } from '@/lib/gestao/datas'
import Segmentos from './Segmentos'
import { FORMAS, dataHora, diaPorExtenso, moeda, numero } from './formato'

// O Painel (plano 3.1, linhas 1 a 4). Recebe tudo por props, no formato das
// rotas /api/gestao/painel e /api/gestao/avisos (PainelTela busca e entrega):
//
//   painel: o JSON de /api/gestao/painel
//   avisos: o JSON de /api/gestao/avisos (undefined enquanto carrega, null se falhou)
//   agora:  ISO do instante da leitura (hora relativa e dias que faltam)

const AGRUPAR = [
  { id: 'dia', rotulo: 'Dia' },
  { id: 'semana', rotulo: 'Semana' },
  { id: 'mes', rotulo: 'Mês' },
]
const NOME_AGRUPAR = { dia: 'dia', semana: 'semana', mes: 'mês' }
// Valor cheio, sem centavos: cabe no cartão de 176 px da tela de 1024 px.
const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const reais = (centavos) => REAIS.format((Number(centavos) || 0) / 100)
const PCT = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

function Cartao({ id, titulo, acao, children }) {
  return (
    <section aria-labelledby={id} className="rounded-md border border-line bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-[16px] font-bold tracking-[-0.01em] text-ink">
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </section>
  )
}

function UltimasVendas({ vendas, aoMudar }) {
  const detalhe = useDetalhe()
  return (
    <Cartao
      id="ultimas-vendas"
      titulo="Últimas vendas"
      acao={
        <Link href="/gestao/vendas" prefetch={false} className="link-signal min-h-11 !text-[14px] md:min-h-0">
          Ver todas
        </Link>
      }
    >
      {vendas.length === 0 && <p className="mt-3 text-[14.5px] text-ink-muted">Ainda não há vendas pagas.</p>}
      <ul className="-mx-4 mt-3 sm:-mx-5">
        {vendas.map((v) => (
          <li key={v.id} className="border-t border-line">
            <button
              type="button"
              onClick={() => detalhe.abrir(v.cliente.id, aoMudar)}
              className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-paper/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink sm:px-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-ink">
                  {v.cliente.nome || v.cliente.email}
                </span>
                <span className="figs block truncate text-[13px] text-ink-muted">
                  {dataHora(v.em).replace(/\/\d{4}/, '')}, {FORMAS[v.forma] || 'sem forma'}, {v.fonte}
                </span>
              </span>
              <span className="figs shrink-0 text-[14.5px] font-semibold text-ink">{moeda(v.valor_centavos)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Cartao>
  )
}

const PRODUTOS = [
  ['acervo', 'Acervo · 2.000 VS'],
  ['mensal', 'Palco · mensal'],
  ['anual', 'Palco · anual'],
  ['acervo_palco', 'Acervo comprado no Palco'],
]

// Só no Painel geral: quantas vendas e quanto cada produto fez hoje, ontem e no mês.
function PorProduto({ dados }) {
  const celula = (v) => (
    <td className="px-2 py-2.5 text-right align-top sm:px-3">
      <span className="block font-semibold text-ink">{numero(v.vendas)}</span>
      <span className="block text-[12px] text-ink-muted">{reais(v.centavos)}</span>
    </td>
  )
  return (
    <Cartao id="painel-produtos" titulo="Vendas por produto">
      <div className="mt-3 overflow-x-auto">
        <table className="figs w-full min-w-[300px] text-[13.5px]">
          <caption className="sr-only">Vendas e valor bruto por produto: hoje, ontem e este mês</caption>
          <thead>
            <tr className="border-b border-line text-[12.5px] text-ink-muted">
              <th scope="col" className="py-2 pr-2 text-left font-semibold">Produto</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold sm:px-3">Hoje</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold sm:px-3">Ontem</th>
              <th scope="col" className="px-2 py-2 text-right font-semibold sm:px-3">Este mês</th>
            </tr>
          </thead>
          <tbody>
            {PRODUTOS.filter(([chave]) => dados.hoje[chave]).map(([chave, nome]) => (
              <tr key={chave} className="border-b border-line last:border-0">
                <th scope="row" className="py-2.5 pr-2 text-left align-top font-medium text-ink">{nome}</th>
                {celula(dados.hoje[chave])}
                {celula(dados.ontem[chave])}
                {celula(dados.mes[chave])}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dados.hoje.mensal && <p className="mt-2 text-[12.5px] text-ink-muted">No Palco conta cada cobrança aprovada, renovação inclusa.</p>}
    </Cartao>
  )
}

export default function Painel({ painel, avisos, agora, agrupar = 'dia', onAgrupar, aoMudar, titulo = 'Painel' }) {
  const { atual, anterior, serie, fontes, ultimas_vendas: vendas, atividade } = painel
  const porDia = serie.map((s) => s.centavos)
  const porDiaCompras = serie.map((s) => s.compras)
  const tickets = serieDeTicket(serie)
  const serieVendas = serie.map((s) => ({ chave: s.chave, rotulo: s.rotulo, valor: s.compras }))

  return (
    <>
      <CabecalhoPagina
        titulo={titulo}
        texto={
          (painel.geral ? 'Tudo que vendeu: Acervo + Palco mensal e anual.' : 'O que vendeu, de onde veio e o que precisa de você.') +
          ' As setas comparam com o período anterior (' +
          diaPorExtenso(painel.anterior_de) +
          (painel.anterior_de === painel.anterior_ate ? '' : ' a ' + diaPorExtenso(painel.anterior_ate)) +
          ').'
        }
        comPeriodo
      />

      {painel.agora && <section aria-label="Agora" className="mb-4 grid grid-cols-3 gap-2 rounded-md border border-line bg-paper p-3 sm:gap-4 sm:p-5">
        {[
          ['Hoje', painel.agora.hoje], ['Ontem', painel.agora.ontem], ['Este mês', painel.agora.mes],
        ].map(([rotulo, dados]) => <div key={rotulo} className="min-w-0 border-r border-line last:border-0">
          <p className="text-[12px] text-ink-muted sm:text-[14px]">{rotulo}</p>
          <p className="figs mt-1 text-[15px] font-bold text-ink sm:text-[22px]">{reais(dados.centavos)}</p>
          <p className="figs text-[11px] text-ink-muted sm:text-[13px]">{numero(dados.vendas)} {dados.vendas === 1 ? 'venda' : 'vendas'}</p>
        </div>)}
      </section>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi
          rotulo="Faturamento"
          valor={reais(atual.faturamento_centavos)}
          variacao={variacao(atual.faturamento_centavos, anterior.faturamento_centavos)}
          serie={porDia}
          rotuloSerie="Faturamento por dia"
          detalhe={painel.geral ? 'Acervo ' + reais(painel.acervo_atual.faturamento_centavos) + ' · Palco ' + reais(painel.palco_atual.centavos)
            : painel.acervo_no_palco ? 'Site ' + reais(painel.acervo_atual.faturamento_centavos) + ' · no app ' + reais(painel.palco_atual.centavos) : undefined}
        />
        <Kpi
          rotulo="Vendas"
          valor={numero(atual.vendas)}
          variacao={variacao(atual.vendas, anterior.vendas)}
          detalhe={painel.geral ? 'Acervo ' + numero(painel.acervo_atual.vendas) + ' · Palco ' + numero(painel.palco_atual.vendas)
            : painel.acervo_no_palco ? 'Site ' + numero(painel.acervo_atual.vendas) + ' · no app ' + numero(painel.palco_atual.vendas) : numero(atual.clientes_novos) + ' clientes novos'}
          serie={porDiaCompras}
          rotuloSerie="Vendas por dia"
        />
        <Kpi
          rotulo="Ticket médio"
          valor={moeda(atual.ticket_centavos)}
          variacao={variacao(atual.ticket_centavos, anterior.ticket_centavos)}
          serie={tickets}
          rotuloSerie="Ticket médio por dia"
        />
        <Kpi
          rotulo="Carrinho para compra"
          valor={PCT.format(atual.conversao / 100)}
          pontos={anterior.carrinhos > 0 ? atual.conversao - anterior.conversao : null}
          detalhe={
            numero(atual.carrinhos) + (atual.carrinhos === 1 ? ' carrinho, ' : ' carrinhos, ') +
            numero(atual.recuperados) + (atual.recuperados === 1 ? ' recuperado' : ' recuperados')
          }
        />
      </div>

      <Grafico
        className="mt-4"
        altura={300}
        titulo={'Faturamento por ' + NOME_AGRUPAR[agrupar]}
        subtitulo={'Total ' + moeda(atual.faturamento_centavos) + ' · antes ' + moeda(anterior.faturamento_centavos) + ' · bruto, sem taxas'}
        serie={serie}
        acoes={
          <Segmentos
            opcoes={AGRUPAR}
            valor={agrupar}
            onEscolher={onAgrupar}
            rotulo="Agrupar por"
            tamanho="compacto"
          />
        }
      />

      {painel.por_produto && <div className="mt-4"><PorProduto dados={painel.por_produto} /></div>}
      {painel.palco_indisponivel && <p role="status" className="mt-4 rounded-md border border-line bg-white px-4 py-3 text-[13.5px] text-ink-muted">O banco do Palco não respondeu: estes números são só do Acervo.</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <div>
          <Grafico
            className="h-full"
            altura={260}
            titulo={'Vendas por ' + NOME_AGRUPAR[agrupar]}
            subtitulo={numero(atual.vendas) + (atual.vendas === 1 ? ' venda' : ' vendas') + ' · antes ' + numero(anterior.vendas)}
            serie={serieVendas}
            formato="numero"
            unidade="vendas pagas"
          />
        </div>
        <Cartao id="funil-checkout" titulo="Funil do checkout">
          <p className="mt-1 text-[12px] text-ink-muted">Carrinho = pessoa que deixou nome, e-mail e celular no checkout.</p>
          <div className="mt-4">
            <Funil3D rotulo="Funil do checkout" etapas={[
              { id: 'carrinhos', rotulo: 'Carrinhos', valor: atual.carrinhos },
              { id: 'pagaram', rotulo: 'Pagaram', valor: atual.carrinhos_pagos },
              { id: 'recuperados', rotulo: 'Recuperados por lembrete', valor: atual.recuperados },
            ]} />
          </div>
        </Cartao>
        <Cartao
          id="de-onde-vieram"
          titulo="De onde vieram as vendas"
          acao={<Link href={'/gestao/campanhas' + (painel.de && painel.ate ? '?de=' + painel.de + '&ate=' + painel.ate : '')} prefetch={false} className="link-signal min-h-11 !text-[14px]">Ver campanhas</Link>}
        >
          <div className="mt-4">
            {fontes.length === 0 ? (
              <p className="text-[14.5px] text-ink-muted">Nenhuma venda paga neste período.</p>
            ) : (
              <BarrasHorizontais
                rotuloLista="Vendas por fonte"
                itens={fontes.map((f) => ({
                  id: f.fonte,
                  rotulo: f.fonte,
                  valor: f.centavos,
                  texto: numero(f.vendas) + (f.vendas === 1 ? ' venda, ' : ' vendas, ') + reais(f.centavos),
                }))}
              />
            )}
          </div>
        </Cartao>
      </div>

      <div className="mt-4">
        <Avisos
          avisos={avisosDaApi(avisos, agora)}
          estado={avisos === undefined ? 'carregando' : avisos === null ? 'erro' : 'ok'}
        />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <UltimasVendas vendas={vendas} aoMudar={aoMudar} />
        <Atividade itens={itensDaAtividade(atividade)} agora={agora} />
      </div>
    </>
  )
}
