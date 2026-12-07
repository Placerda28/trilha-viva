'use client'

import { useState } from 'react'
import { useGestao } from '../useGestao'
import { usePeriodo } from '../usePeriodo'

// Peças comuns das telas do Palco na gestão. Os dados vêm de /api/gestao/palco/dados?visao=...
// (lib/gestao/palco-dados.js). Valores em dinheiro só chegam para o master.

export const AGRUPAMENTOS = [
  { id: 'dia', rotulo: 'Dia' },
  { id: 'semana', rotulo: 'Semana' },
  { id: 'mes', rotulo: 'Mês' },
]

export function urlPalco(visao, periodo, extra = {}) {
  if (!periodo.valido) return null
  const p = new URLSearchParams({ visao, de: periodo.de, ate: periodo.ate })
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  return '/api/gestao/palco/dados?' + p
}

export function usePalco(visao, extra = {}) {
  const periodo = usePeriodo()
  const [tentativa, setTentativa] = useState(0)
  const r = useGestao(urlPalco(visao, periodo, extra), tentativa)
  return { ...r, periodo, tentar: () => setTentativa((n) => n + 1) }
}

const dataHoraBr = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
const dataBr = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' })
export const quando = (s, comHora = false) => (s ? (comHora ? dataHoraBr : dataBr).format(s * 1000) : '—')
export const diaIso = (d) => (d ? d.split('-').reverse().join('/') : '—')

export const NOMES_ESTADO = {
  pendente: 'Pendente', ativa: 'Ativa', reativada: 'Ativa (reativada)', pagamento_recusado: 'Pagamento recusado',
  cancelada: 'Cancelada', pausada: 'Pausada',
}
export const NOMES_PLANO = { mensal: 'Mensal', anual: 'Anual' }

export const classeBotaoPequeno = 'inline-flex h-11 items-center justify-center rounded border border-line bg-white px-3 text-[13px] font-medium text-ink hover:bg-mist md:h-8'

// Tabela no computador e lista no celular, com as mesmas colunas.
export function Tabela({ colunas, linhas, chave, rotulo }) {
  return (
    <>
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className="w-full bg-white text-left text-[13.5px] text-ink" aria-label={rotulo}>
          <thead className="border-b border-line text-[13px] text-ink-muted"><tr>
            {colunas.map((c) => <th key={c.rotulo} scope="col" className={'px-3 py-2 font-semibold ' + (c.direita ? 'text-right' : '')}>{c.rotulo}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-line">{linhas.map((l, i) => (
            <tr key={chave(l, i)} className="even:bg-mist/40">
              {colunas.map((c) => <td key={c.rotulo} className={'px-3 py-2 align-top ' + (c.direita ? 'figs text-right' : 'break-words')}>{c.celula(l)}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <ul className="mt-3 divide-y divide-line border-y border-line bg-white md:hidden" aria-label={rotulo}>{linhas.map((l, i) => (
        <li key={chave(l, i)} className="space-y-1 px-3 py-2 even:bg-mist/40">
          {colunas.map((c) => (
            <p key={c.rotulo} className="text-[13.5px]"><span className="text-[12px] text-ink-muted">{c.rotulo}: </span>{c.celula(l)}</p>
          ))}
        </li>
      ))}</ul>
    </>
  )
}
