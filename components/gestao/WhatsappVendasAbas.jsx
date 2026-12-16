'use client'

import { dataHora, numero } from './formato'
import { celular } from './whatsappUtil'
import { EstadoWhatsapp } from './WhatsappEstado'

export function SequenciasVendas({ sequencias }) {
  return <>
    <p className="mt-5 text-[13.5px] text-ink-muted">Envios automáticos pelo número de vendas.</p>
    <ul className="mt-4 divide-y divide-line rounded border border-line bg-white">
      {sequencias.map((s) => <li key={s.id} className="px-4 py-4">
        <p className="font-semibold text-ink">{s.nome}</p>
        <p className="figs mt-1 text-[13px] text-ink-muted">{numero(s.hoje)} hoje · {numero(s.sete_dias)} nos últimos 7 dias · {numero(s.total)} no total</p>
        <p className="figs mt-1 text-[13px] text-ink-muted">Reservas: {numero(s.reservas.enviado)} enviadas · {numero(s.reservas.incerto)} incertas · {numero(s.reservas.reservado)} pendentes</p>
        <p className="figs mt-1 text-[13px] text-ink-muted">Último envio: {s.ultimo ? celular(s.ultimo.telefone) + ' · ' + dataHora(s.ultimo.em) : 'nenhum'}</p>
        <p className="figs mt-1 text-[13px] text-ink-muted">Descadastros: {numero(s.descadastros)}</p>
      </li>)}
    </ul>
    <p className="mt-2 text-[12.5px] text-ink-muted">Reservas valem para as mensagens do Palco. Descadastros gerais aparecem em todas as sequências.</p>
  </>
}

export function RoboVendas({ dados, onMudou }) {
  const { estado, pausa, rodada } = dados
  const conexao = !estado.pronto ? 'Desligado ou sem configuração' : estado.conexao?.conectado
    ? 'Conectado' + (estado.conexao.telefone ? ' · ' + estado.conexao.telefone : '')
    : 'Ligado, mas o celular não está conectado na W-API'
  return <div className="mt-5">
    <div className="mb-5 rounded border border-line bg-white px-4 py-4 sm:px-5">
      <p className="text-[13px] text-ink-muted">W-API de vendas</p>
      <p className="mt-0.5 text-[17px] font-bold text-ink">{conexao}</p>
      {estado.faltando?.length > 0 && <p className="mt-1 text-[13px] text-ink-muted">Falta configurar: {estado.faltando.join(', ')}</p>}
    </div>
    <EstadoWhatsapp estado={pausa} onMudou={onMudou} fonte="vendas" />
    <div className="rounded border border-line bg-white px-4 py-4 sm:px-5">
      <p className="font-semibold text-ink">Envios automáticos</p>
      <p className="mt-1 text-[13.5px] text-ink-muted">Horário: 9h às 20h · limite por rodada: {rodada ? numero(rodada.limite_rodada) : '—'}</p>
      <p className="mt-1 text-[13.5px] text-ink-muted">Última rodada: {rodada ? dataHora(rodada.rodada_em) : 'ainda não registrada'}</p>
      {rodada?.desconectado_desde && <p className="mt-1 text-[13.5px] text-red-800">Desconectado desde {dataHora(rodada.desconectado_desde)} · {numero(rodada.acessos_pendentes)} acessos na fila</p>}
      {[
        ['leads', 'Funil VS grátis (WAPI_LEADS)'],
        ['pos_compra', 'Pós-compra do Palco (WAPI_POS_COMPRA)'],
        ['palco_teste', 'Teste do Palco (WAPI_PALCO_TESTE)'],
      ].map(([id, nome]) => <p key={id} className="mt-2 text-[13.5px] text-ink-muted">
        {nome}: {rodada ? (rodada[id] ? 'ligada' : 'desligada') : 'aguardando rodada'}
      </p>)}
    </div>
  </div>
}
