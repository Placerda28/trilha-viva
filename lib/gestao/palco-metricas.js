import { montarSerie } from './datas.js'

// Contas da gestão do Palco que não dependem do banco (testadas em tests/).
// Datas do D1 do Palco são segundos Unix; o período da gestão vem em dias de Brasília.

export const PRECO_PADRAO = { mensal: 1990, anual: 11990 }
export const ESTADOS_ATIVOS = ['ativa', 'reativada']

// Período AAAA-MM-DD (Brasília, UTC-3) em segundos Unix [inicio, fim).
export function periodoEmSegundos({ de, ate }) {
  const inicio = Date.parse(de + 'T03:00:00Z') / 1000
  const fim = Date.parse(ate + 'T03:00:00Z') / 1000 + 86400
  return { inicio, fim }
}

// MRR em centavos: o anual conta 1/12 por mês. `assinaturas` = [{ modalidade, valor_centavos }],
// com o valor da última cobrança aprovada (ou null, então vale o preço padrão).
export function calcularMrr(assinaturas) {
  let total = 0
  for (const a of assinaturas) {
    const valor = Number(a.valor_centavos) || PRECO_PADRAO[a.modalidade] || 0
    total += a.modalidade === 'anual' ? valor / 12 : valor
  }
  return Math.round(total)
}

export const percentual = (parte, total) => (total ? Math.round((parte / total) * 1000) / 10 : 0)

// Lucro só desconta a taxa do Mercado Pago e os estornos (decisão de 07/12/2026).
export function calcularFinanceiro({ receita = 0, liquido = 0, estornos = 0 }) {
  const taxas = Math.max(0, receita - liquido)
  return { receita, taxas, estornos, lucro: receita - taxas - estornos }
}

// Membro da equipe não vê valores (decisão de 07/12/2026): some tudo que é dinheiro.
const CHAVES_DINHEIRO = ['mrr', 'arpu', 'ltv', 'financeiro', 'serie_receita', 'total_pago', 'valor_centavos', 'liquido_centavos']
export function semValores(dados) {
  if (Array.isArray(dados)) return dados.map(semValores)
  if (!dados || typeof dados !== 'object') return dados
  const saida = {}
  for (const [k, v] of Object.entries(dados)) {
    if (CHAVES_DINHEIRO.includes(k)) continue
    saida[k] = semValores(v)
  }
  return saida
}

// Linhas { dia, valor } do SQL viram a série da gestão (com rótulo e agrupamento) pelo montarSerie,
// que já soma por semana ou mês. Em `centavos` quando é dinheiro, em `valor` quando é contagem.
export function serie(periodo, agrupar, linhas, dinheiro = false) {
  return montarSerie({
    de: periodo.de, ate: periodo.ate, agrupar,
    linhas: linhas.map((l) => ({ chave: l.dia, compras: dinheiro ? Number(l.compras) || 0 : Number(l.valor) || 0, centavos: dinheiro ? Number(l.valor) || 0 : 0 })),
  }).map((s) => (dinheiro ? s : { chave: s.chave, rotulo: s.rotulo, valor: s.compras }))
}
