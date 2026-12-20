import { diaBrasiliaDeUtc, montarSerie, somarDias } from './datas.js'
import { periodoEmSegundos } from './palco-metricas.js'

// Painel geral = Acervo (D1 do site) + Palco (D1 `palco-app`). Só leitura nos dois bancos.
// Venda do Palco = cobrança aprovada com valor: assinatura (mensal ou anual, renovação inclusa,
// porque é dinheiro que entrou) e o Acervo comprado dentro do app (tipo 'vitalicio').

const DIA = "date(pago_em - 10800, 'unixepoch')"
const PRODUTO = "CASE WHEN tipo = 'vitalicio' THEN 'acervo_palco' WHEN modalidade = 'anual' THEN 'anual' ELSE 'mensal' END"
const PAGO = "status = 'approved' AND valor_centavos > 0 AND tipo IN ('assinatura', 'vitalicio')"
// Visão do Acervo: só o Acervo comprado dentro do app.
const PAGO_ACERVO = "status = 'approved' AND valor_centavos > 0 AND tipo = 'vitalicio'"
export const PRODUTOS_PALCO = ['mensal', 'anual', 'acervo_palco']

const linhas = (r) => (Array.isArray(r?.results) ? r.results : [])
const vazio = () => ({ vendas: 0, centavos: 0 })

export async function vendasPalco(db, periodo, anterior, agora = new Date(), { soAcervo = false } = {}) {
  const filtro = soAcervo ? PAGO_ACERVO : PAGO
  const produtos = soAcervo ? ['acervo_palco'] : PRODUTOS_PALCO
  const p = periodoEmSegundos(periodo)
  const a = periodoEmSegundos(anterior)
  const hoje = diaBrasiliaDeUtc(agora.toISOString())
  const ontem = somarDias(hoje, -1)
  const mes = hoje.slice(0, 7) + '-01'
  // No dia 1, ontem é do mês passado: a janela começa no mais antigo dos dois.
  const desde = Date.parse((ontem < mes ? ontem : mes) + 'T03:00:00Z') / 1000
  const [rDias, rAnterior, rAgora] = await db.batch([
    db.prepare(`SELECT ${DIA} AS chave, COUNT(*) AS compras, SUM(valor_centavos) AS centavos FROM pagamentos_mp
      WHERE ${filtro} AND pago_em >= ?1 AND pago_em < ?2 GROUP BY 1`).bind(p.inicio, p.fim),
    db.prepare(`SELECT COUNT(*) AS compras, COALESCE(SUM(valor_centavos), 0) AS centavos FROM pagamentos_mp
      WHERE ${filtro} AND pago_em >= ?1 AND pago_em < ?2`).bind(a.inicio, a.fim),
    db.prepare(`SELECT ${DIA} AS dia, ${PRODUTO} AS produto, COUNT(*) AS n, SUM(valor_centavos) AS centavos FROM pagamentos_mp
      WHERE ${filtro} AND pago_em >= ?1 GROUP BY 1, 2`).bind(desde),
  ])

  const porProduto = { hoje: {}, ontem: {}, mes: {} }
  for (const janela of Object.values(porProduto)) for (const k of produtos) janela[k] = vazio()
  for (const l of linhas(rAgora)) {
    const alvos = []
    if (l.dia === hoje) alvos.push('hoje')
    if (l.dia === ontem) alvos.push('ontem')
    if (l.dia >= mes) alvos.push('mes')
    for (const j of alvos) {
      const item = porProduto[j][l.produto]
      if (!item) continue
      item.vendas += Number(l.n || 0)
      item.centavos += Number(l.centavos || 0)
    }
  }
  const atual = linhas(rDias).reduce((t, l) => ({ vendas: t.vendas + Number(l.compras || 0), centavos: t.centavos + Number(l.centavos || 0) }), vazio())
  const ant = linhas(rAnterior)[0] || {}
  return {
    dias: linhas(rDias),
    atual,
    anterior: { vendas: Number(ant.compras || 0), centavos: Number(ant.centavos || 0) },
    por_produto: porProduto,
  }
}

function somarResumo(resumo, palco) {
  const faturamento = resumo.faturamento_centavos + palco.centavos
  const vendas = resumo.vendas + palco.vendas
  return { ...resumo, faturamento_centavos: faturamento, vendas, ticket_centavos: vendas ? Math.round(faturamento / vendas) : 0 }
}

// Junta o Palco ao painel do Acervo. Carrinhos, origem, últimas vendas e atividade continuam do Acervo.
// escopo 'acervo': o Palco traz só o Acervo comprado no app (vendasPalco com soAcervo).
export function somarPalcoAoPainel(painel, palco, escopo = 'geral') {
  const seriePalco = montarSerie({ de: painel.de, ate: painel.ate, agrupar: painel.agrupar, linhas: palco.dias })
  const agoraGeral = {}
  const porProduto = {}
  for (const j of ['hoje', 'ontem', 'mes']) {
    const acervo = painel.agora?.[j] || vazio()
    porProduto[j] = { acervo, ...palco.por_produto[j] }
    agoraGeral[j] = Object.values(porProduto[j]).reduce((t, v) => ({ vendas: t.vendas + v.vendas, centavos: t.centavos + v.centavos }), vazio())
  }
  return {
    ...painel,
    geral: escopo === 'geral',
    acervo_no_palco: escopo === 'acervo',
    acervo_atual: painel.atual,
    palco_atual: palco.atual,
    atual: somarResumo(painel.atual, palco.atual),
    anterior: somarResumo(painel.anterior, palco.anterior),
    agora: agoraGeral,
    por_produto: porProduto,
    serie: painel.serie.map((s, i) => ({
      ...s,
      compras: s.compras + (seriePalco[i]?.compras || 0),
      centavos: s.centavos + (seriePalco[i]?.centavos || 0),
    })),
  }
}
