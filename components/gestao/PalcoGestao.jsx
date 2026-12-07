'use client'

import { useState } from 'react'
import { CabecalhoPagina } from './Casca'
import { Aviso, Esqueleto, Vazio } from './Estados'
import { moeda, numero } from './formato'
import { ConfirmarSenha } from './Palco'
import { useGestao } from './useGestao'

// Telas do Palco na Gestão. Os números vêm do Worker do Palco (assinaturas, mensalidades,
// testes e leads ficam no banco dele); o site só lê, com a mesma senha dos relatos.

const DIA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' })
const data = (s) => (s ? DIA.format(s * 1000) : '—')
const pct = (v) => (v === null || v === undefined ? '—' : String(v).replace('.', ',') + '%')

const ESTADOS = {
  pendente: 'Esperando pagamento', ativa: 'Ativa', reativada: 'Ativa (voltou)',
  pagamento_recusado: 'Cartão recusado', cancelada: 'Cancelada', pausada: 'Pausada',
}
const COBRANCA = { approved: 'Paga', rejected: 'Recusada', refunded: 'Estornada', charged_back: 'Contestada' }
const TESTES = { conta7: '7 dias', conta3: '3 dias', semconta: '3 dias (sem conta)' }

function usePalco(vista) {
  const [tentativa, setTentativa] = useState(0)
  const estado = useGestao('/api/gestao/palco/dados?vista=' + vista, tentativa)
  return { ...estado, tentar: () => setTentativa((n) => n + 1) }
}

// Senha, erro e carregando são iguais em todas as telas.
function Conteudo({ estado, children }) {
  if (estado.statusErro === 401) return <ConfirmarSenha mensagem={estado.erro} onConfirmar={estado.tentar} />
  if (estado.erro) return <Aviso erro={estado.erro} onTentar={estado.tentar} />
  if (estado.carregando || !estado.dados) return <Esqueleto linhas={5} />
  return children(estado.dados)
}

function Cartao({ rotulo, valor, detalhe }) {
  return (
    <div className="rounded-md border border-line bg-white p-4 sm:p-5">
      <p className="text-[13.5px] text-ink-muted">{rotulo}</p>
      <p className="figs mt-1.5 text-[24px] font-bold leading-none tracking-[-0.02em] text-ink sm:text-[28px]">{valor}</p>
      {detalhe && <p className="mt-2 text-[13px] text-ink-muted">{detalhe}</p>}
    </div>
  )
}

function Tabela({ colunas, linhas, chave, celulas }) {
  return (
    <div className="mt-5 overflow-x-auto rounded border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-mist text-ink">
          <tr>{colunas.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-4 py-3">{c}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={linha[chave]} className="border-t border-line">
              {celulas(linha).map((v, i) => <td key={colunas[i]} className="px-4 py-3 align-top">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LinhaTeste({ titulo, t }) {
  return (
    <Cartao
      rotulo={titulo}
      valor={t ? pct(t.conversao) : '—'}
      detalhe={t
        ? `${numero(t.total)} leads · ${numero(t.em_andamento)} testando agora · ${numero(t.convertidos)} compraram`
        : 'Nenhum teste ainda.'}
    />
  )
}

export function VisaoPalco() {
  const estado = usePalco('metricas')
  return (
    <section aria-label="Visão do Palco">
      <CabecalhoPagina titulo="Visão do Palco" texto="Assinaturas do aplicativo. O mês começa no dia 1, horário de Brasília." />
      <Conteudo estado={estado}>
        {(m) => (
          <>
            <h2 className="mt-2 text-[16px] font-semibold text-ink">Assinantes e receita</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Cartao rotulo="Assinantes ativos" valor={numero(m.assinantes.ativos)}
                detalhe={`${numero(m.assinantes.mensal)} mensal · ${numero(m.assinantes.anual)} anual`} />
              <Cartao rotulo="Receita recorrente por mês" valor={moeda(m.mrr_centavos)}
                detalhe="Estimada pelos preços de hoje; o anual entra dividido por 12." />
              <Cartao rotulo="Recebido no mês" valor={moeda(m.receita.liquido_mes_centavos)}
                detalhe={`${moeda(m.receita.bruto_mes_centavos)} cobrado − ${moeda(m.receita.taxa_mes_centavos)} de taxa · ${numero(m.receita.cobrancas_mes)} mensalidades`} />
              <Cartao rotulo="Recebido desde o início" valor={moeda(m.receita.liquido_total_centavos)}
                detalhe={`${moeda(m.receita.bruto_total_centavos)} cobrado`} />
            </div>
            <h2 className="mt-7 text-[16px] font-semibold text-ink">Permanência</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Cartao rotulo="Tempo médio de assinatura"
                valor={m.permanencia_media_dias === null ? '—' : numero(m.permanencia_media_dias) + ' dias'}
                detalhe={`Base: ${numero(m.permanencia_base)} assinaturas pagas`} />
              <Cartao rotulo="Cancelamentos no mês" valor={numero(m.assinantes.cancelados_mes)}
                detalhe={`Taxa de cancelamento: ${pct(m.assinantes.cancelamento_mes_pct)}`} />
              <Cartao rotulo="Cartão recusado" valor={numero(m.assinantes.com_pagamento_recusado)}
                detalhe="Ainda com acesso, no prazo de tolerância." />
              <Cartao rotulo="Esperando o 1º pagamento" valor={numero(m.assinantes.pendentes)} />
            </div>
            <h2 className="mt-7 text-[16px] font-semibold text-ink">Testes grátis: quantos viram assinatura</h2>
            <p className="mt-1 text-[13.5px] text-ink-muted">A porcentagem conta só testes que já terminaram.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <LinhaTeste titulo="Teste de 7 dias (clientes do acervo)" t={m.testes.conta7} />
              <LinhaTeste titulo="Teste de 3 dias (com conta)" t={m.testes.conta3} />
              <LinhaTeste titulo="Teste de 3 dias (sem conta)" t={m.testes.semconta} />
            </div>
            <p className="mt-6 text-[13.5px] text-ink-muted">
              Acervo vitalício comprado pelo Palco: {numero(m.acervo_vendido_no_palco)}.
              As vendas do acervo pelo site estão em Pedidos.
            </p>
          </>
        )}
      </Conteudo>
    </section>
  )
}

export function AssinantesPalco() {
  const estado = usePalco('assinantes')
  return (
    <section aria-label="Assinantes do Palco">
      <CabecalhoPagina titulo="Assinantes do Palco" texto="As 500 assinaturas mais recentes, de qualquer situação." />
      <Conteudo estado={estado}>
        {({ assinantes }) => assinantes.length ? (
          <Tabela colunas={['E-mail', 'Plano', 'Situação', 'Desde', 'Acesso até', 'Pago', 'Veio do teste']}
            linhas={assinantes} chave="referencia"
            celulas={(a) => [
              <span key="e" className="break-all">{a.email}</span>,
              a.modalidade === 'anual' ? 'Anual' : 'Mensal',
              ESTADOS[a.estado] || a.estado,
              data(a.criado_em),
              a.estado === 'cancelada' ? `${data(a.valido_ate)} (cancelou ${data(a.cancelada_em)})` : data(a.valido_ate),
              `${moeda(a.pago_centavos)} (${numero(a.mensalidades_pagas)}x)`,
              TESTES[a.teste] || 'Não',
            ]} />
        ) : <Vazio titulo="Nenhuma assinatura ainda" texto="Quando alguém assinar pelo aplicativo, aparece aqui." />}
      </Conteudo>
    </section>
  )
}

export function MensalidadesPalco() {
  const estado = usePalco('cobrancas')
  return (
    <section aria-label="Mensalidades do Palco">
      <CabecalhoPagina titulo="Mensalidades" texto="Cada cobrança do Mercado Pago, com a taxa descontada. As 500 mais recentes." />
      <Conteudo estado={estado}>
        {({ cobrancas }) => cobrancas.length ? (
          <Tabela colunas={['Data', 'E-mail', 'Plano', 'Situação', 'Valor', 'Taxa', 'Líquido']}
            linhas={cobrancas} chave="fatura_id"
            celulas={(k) => [
              data(k.cobrada_em),
              <span key="e" className="break-all">{k.email}</span>,
              k.modalidade === 'anual' ? 'Anual' : 'Mensal',
              COBRANCA[k.status] || k.status,
              k.valor_centavos === null ? '—' : moeda(k.valor_centavos),
              k.taxa_centavos === null ? '—' : moeda(k.taxa_centavos),
              k.valor_centavos === null ? '—' : moeda(k.valor_centavos - (k.taxa_centavos || 0)),
            ]} />
        ) : <Vazio titulo="Nenhuma mensalidade registrada"
          texto="As cobranças passam a ser guardadas a partir da atualização do Palco de dezembro de 2026." />}
      </Conteudo>
    </section>
  )
}

export function LeadsPalco({ dias }) {
  const estado = usePalco(dias === 7 ? 'leads7' : 'leads3')
  const texto = dias === 7
    ? 'Clientes do acervo que pediram o teste de 7 dias no aplicativo.'
    : 'Quem pediu o teste de 3 dias, com conta ou só instalando o aplicativo.'
  return (
    <section aria-label={`Leads do teste de ${dias} dias`}>
      <CabecalhoPagina titulo={`Leads teste ${dias} dias`} texto={texto + ' O envio de mensagens vem depois, pela W-API.'} />
      <Conteudo estado={estado}>
        {({ leads }) => leads.length ? (
          <Tabela colunas={['Cadastro', 'Nome', 'E-mail', 'WhatsApp', 'Aceita ofertas', 'Teste', 'Comprou']}
            linhas={leads} chave="id"
            celulas={(l) => [
              data(l.criado_em),
              l.nome,
              <span key="e" className="break-all">{l.email}</span>,
              <span key="w" className="whitespace-nowrap">{l.celular}</span>,
              l.consentimento_ofertas ? 'Sim' : 'Não',
              l.teste_inicio ? `${data(l.teste_inicio)} a ${data(l.teste_fim)}` : 'Não começou',
              l.convertido ? 'Sim' : 'Não',
            ]} />
        ) : <Vazio titulo="Nenhum lead ainda" texto="Os cadastros feitos no aplicativo aparecem aqui." />}
      </Conteudo>
    </section>
  )
}
