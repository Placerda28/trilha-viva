'use client'

import Link from 'next/link'
import { Aviso } from '../Estados'
import Kpi from '../Kpi'
import { moeda, numero } from '../formato'
import { usePalco } from './comum'

// O Palco no Painel geral: os números principais, com link para a Visão do Palco.
// Se o banco do Palco falhar, só este bloco mostra o aviso; o resto do Painel segue.
export default function ResumoPalcoPainel() {
  const { dados, erro, periodo, tentar } = usePalco('resumo')
  if (!periodo.valido) return null
  const consulta = `?de=${periodo.de}&ate=${periodo.ate}`
  return (
    <section className="mt-8" aria-labelledby="painel-palco">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="painel-palco" className="text-[18px] font-bold">Palco</h2>
        <Link href={'/gestao/palco' + consulta} prefetch={false} className="inline-flex min-h-11 items-center text-[14px] underline">Ver a Visão do Palco</Link>
      </div>
      {erro ? <Aviso erro={erro} onTentar={tentar} /> : !dados ? <p className="mt-3 text-[13px] text-ink-muted">Carregando o Palco…</p> : (
        <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {dados.master
            ? <Kpi rotulo="Receita do Palco" valor={moeda(dados.financeiro.receita)} detalhe={'Lucro: ' + moeda(dados.financeiro.lucro) + ' · MRR ' + moeda(dados.mrr)} />
            : <Kpi rotulo="Novos assinantes" valor={numero(dados.movimento.novos)} />}
          <Kpi rotulo="Assinantes ativos" valor={numero(dados.assinantes.ativos)} detalhe={numero(dados.movimento.cancelados) + ' cancelamentos no período'} />
          <Kpi rotulo="Conversão dos testes" valor={dados.testes['3'].conversao.toLocaleString('pt-BR') + '% · ' + dados.testes['7'].conversao.toLocaleString('pt-BR') + '%'} detalhe="3 dias · 7 dias" />
          <Kpi rotulo="Downloads do app" valor={numero(dados.downloads)} />
        </div>
      )}
    </section>
  )
}
