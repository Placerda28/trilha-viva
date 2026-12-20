import { calcularFinanceiro, calcularMrr, percentual, periodoEmSegundos, serie } from './palco-metricas.js'
import { rotuloFonte } from './painel.js'

// Leitura do D1 do Palco (`palco-app`) direto pela gestão, pelo binding PALCO_DB do Worker do site.
// Só leitura: o que muda dados do Palco vai ao Worker dele (lib/gestao/palco-rota.js).

export const POR_PAGINA = 25
const DIA_BR = "date(%s - 10800, 'unixepoch')"
const dia = (coluna) => DIA_BR.replace('%s', coluna)

// Mantemos todos os eventos para encontrar a primeira conversão posterior a cada teste.
const PAGANTES = `pagantes AS (
  SELECT usuario_id, pago_em AS desde FROM pagamentos_mp
    WHERE status = 'approved' AND valor_centavos > 0 AND tipo IN ('assinatura', 'vitalicio')
  UNION ALL SELECT usuario_id, ativada_em FROM assinaturas_mp WHERE ativada_em IS NOT NULL
)`

function vendasAgora(linhas, hoje, ontem) {
  const planos = () => ({ mensal: { n: 0, centavos: 0 }, anual: { n: 0, centavos: 0 } })
  const vendas = { hoje: planos(), ontem: planos(), mes: planos() }
  for (const { dia, modalidade, n, centavos } of linhas) {
    if (dia === hoje) vendas.hoje[modalidade] = { n, centavos }
    if (dia === ontem) vendas.ontem[modalidade] = { n, centavos }
    if (dia.slice(0, 7) === hoje.slice(0, 7)) {
      vendas.mes[modalidade].n += n
      vendas.mes[modalidade].centavos += centavos
    }
  }
  return vendas
}

// Fim de uma subconsulta: a pessoa tem (ou teve) aparelho Android na conta.
const ANDROID = "SELECT 1 FROM aparelhos ap WHERE ap.plataforma = 'android' AND ap.usuario_id = "

const linhas = (r) => (Array.isArray(r?.results) ? r.results : [])

export async function resumoPalco(db, periodo, agrupar = 'dia', agora = Math.floor(Date.now() / 1000), previsaoAte) {
  const { inicio, fim } = periodoEmSegundos(periodo)
  const q = (sql, ...v) => db.prepare(sql).bind(...v)
  const local = new Date((agora - 10800) * 1000)
  const hoje = local.toISOString().slice(0, 10)
  const ontem = new Date(local.getTime() - 86400000).toISOString().slice(0, 10)
  const ate = previsaoAte || new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 2, 0)).toISOString().slice(0, 10)
  const limite = Date.parse(ate + 'T00:00:00-03:00') / 1000 + 86400
  const r = await db.batch([
    // 0: assinaturas ativas com o valor da última cobrança aprovada
    q(`SELECT a.modalidade, (SELECT c.valor_centavos FROM pagamentos_mp c WHERE c.referencia = a.referencia
        AND c.status = 'approved' ORDER BY c.pago_em DESC LIMIT 1) AS valor_centavos
       FROM assinaturas_mp a WHERE a.estado IN ('ativa', 'reativada') AND a.valido_ate > ?1`, agora),
    // 1: vitalícios pagos sem estorno
    q(`SELECT COUNT(*) AS n FROM compras_acervo_mp c WHERE c.pagamento_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM estornos_acervo_mp e WHERE e.referencia = c.referencia)`),
    // 2: dinheiro no período. Só assinatura: o Acervo comprado no app conta na Visão do Acervo (18/12/2026).
    q(`SELECT COALESCE(SUM(CASE WHEN status = 'approved' THEN valor_centavos END), 0) AS receita,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN COALESCE(liquido_centavos, valor_centavos) END), 0) AS liquido,
        COUNT(CASE WHEN status = 'approved' AND valor_centavos > 0 THEN 1 END) AS cobrancas
       FROM pagamentos_mp WHERE tipo = 'assinatura' AND pago_em >= ?1 AND pago_em < ?2`, inicio, fim),
    q(`SELECT COALESCE(SUM(valor_centavos), 0) AS estornos FROM pagamentos_mp
       WHERE tipo = 'assinatura' AND status IN ('refunded', 'charged_back') AND atualizado_em >= ?1 AND atualizado_em < ?2`, inicio, fim),
    // 4: entradas, saídas e base no começo do período
    // Cancelamento = assinatura ativada e paga que foi cancelada. Checkout abandonado que o Mercado Pago
    // cancela (ativada_em NULL) e teste que não assinou não contam.
    q(`SELECT COUNT(DISTINCT CASE WHEN ativada_em >= ?1 AND ativada_em < ?2 THEN usuario_id END) AS novos,
        COUNT(DISTINCT CASE WHEN cancelada_em >= ?1 AND cancelada_em < ?2 AND ativada_em <= cancelada_em
          AND EXISTS (SELECT 1 FROM pagamentos_mp p WHERE p.referencia = a.referencia AND p.tipo = 'assinatura'
            AND p.status IN ('approved', 'refunded', 'charged_back') AND p.valor_centavos > 0
            AND p.pago_em <= a.cancelada_em) THEN usuario_id END) AS cancelados,
        COUNT(DISTINCT CASE WHEN ativada_em < ?1 AND (cancelada_em IS NULL OR cancelada_em >= ?1) THEN usuario_id END) AS base_inicio,
        AVG(CASE WHEN ativada_em IS NOT NULL THEN (COALESCE(cancelada_em, ?3) - ativada_em) / 86400.0 END) AS dias_medios
       FROM assinaturas_mp a`, inicio, fim, agora),
    // 5: LTV (todo o histórico)
    q(`SELECT COALESCE(SUM(COALESCE(liquido_centavos, valor_centavos)), 0) AS total,
        COUNT(DISTINCT usuario_id) AS clientes FROM pagamentos_mp WHERE status = 'approved' AND tipo = 'assinatura' AND valor_centavos > 0`),
    // 6: funil dos testes que começaram no período
    q(`WITH ${PAGANTES}, testes_periodo AS (
         SELECT '7' AS tipo, t.usuario_id, t.inicio FROM testes t WHERE t.tipo = 'conta7' AND t.inicio >= ?1 AND t.inicio < ?2
         UNION ALL SELECT '3', t.usuario_id, t.inicio FROM testes t WHERE t.tipo = 'conta3' AND t.inicio >= ?1 AND t.inicio < ?2
         UNION ALL SELECT '3', u.id, l.inicio FROM leads l LEFT JOIN usuarios u ON lower(u.email) = lower(l.email)
           WHERE l.origem = 'palco-teste-sem-conta' AND l.inicio >= ?1 AND l.inicio < ?2)
       SELECT tipo, COUNT(*) AS iniciados,
         SUM(EXISTS (SELECT 1 FROM pagantes p WHERE p.usuario_id = tp.usuario_id AND p.desde > tp.inicio)) AS compraram
       FROM testes_periodo tp GROUP BY tipo`, inicio, fim),
    // 7: downloads do app no período
    q(`SELECT COALESCE(SUM(total), 0) AS n FROM downloads_app WHERE dia >= ?1 AND dia <= ?2`, periodo.de, periodo.ate),
    // 8-10: séries diárias
    // A contagem vai junto: sem ela o tooltip do gráfico mostrava "0 compras".
    q(`SELECT ${dia('pago_em')} AS dia, COUNT(*) AS compras, SUM(valor_centavos) AS valor FROM pagamentos_mp
       WHERE status = 'approved' AND valor_centavos > 0 AND tipo = 'assinatura'
         AND pago_em >= ?1 AND pago_em < ?2 GROUP BY 1`, inicio, fim),
    q(`SELECT ${dia('ativada_em')} AS dia, COUNT(*) AS valor FROM assinaturas_mp
       WHERE ativada_em >= ?1 AND ativada_em < ?2 GROUP BY 1`, inicio, fim),
    q(`SELECT dia, SUM(total) AS valor FROM downloads_app WHERE dia >= ?1 AND dia <= ?2 GROUP BY dia`, periodo.de, periodo.ate),
    // 11-13: celular (Android): assinantes ativos com aparelho Android, downloads e testes do período
    q(`SELECT COUNT(DISTINCT a.usuario_id) AS n FROM assinaturas_mp a
       WHERE a.estado IN ('ativa', 'reativada') AND a.valido_ate > ?1
         AND EXISTS (${ANDROID}a.usuario_id)`, agora),
    q(`SELECT COALESCE(SUM(total), 0) AS n FROM downloads_app WHERE plataforma = 'android' AND dia >= ?1 AND dia <= ?2`, periodo.de, periodo.ate),
    q(`SELECT tipo, COUNT(*) AS n FROM (
         SELECT CASE t.tipo WHEN 'conta7' THEN '7' ELSE '3' END AS tipo FROM testes t
           WHERE t.inicio >= ?1 AND t.inicio < ?2 AND EXISTS (${ANDROID}t.usuario_id)
         UNION ALL SELECT '3' FROM leads l WHERE l.origem = 'palco-teste-sem-conta' AND l.plataforma = 'android'
           AND l.inicio >= ?1 AND l.inicio < ?2) GROUP BY tipo`, inicio, fim),
    // A primeira cobrança é definida pelo histórico inteiro, antes do recorte de datas.
    q(`WITH primeiras AS (
         SELECT referencia, modalidade, pago_em, valor_centavos,
           ROW_NUMBER() OVER (PARTITION BY referencia ORDER BY pago_em, pagamento_id) AS ordem
         FROM pagamentos_mp WHERE status = 'approved' AND tipo = 'assinatura'
           AND valor_centavos > 0 AND referencia IS NOT NULL AND pago_em IS NOT NULL)
       SELECT ${dia('p.pago_em')} AS dia, COALESCE(p.modalidade, a.modalidade) AS modalidade,
         COUNT(*) AS n, SUM(p.valor_centavos) AS centavos
       FROM primeiras p LEFT JOIN assinaturas_mp a ON a.referencia = p.referencia
       WHERE ordem = 1 AND p.pago_em <= ?1 AND ${dia('p.pago_em')} >= MIN(?2, ?3)
         AND COALESCE(p.modalidade, a.modalidade) IN ('mensal', 'anual') GROUP BY 1, 2`,
       agora, ontem, hoje.slice(0, 8) + '01'),
    q(`SELECT COUNT(*) AS renovacoes, COALESCE(SUM(p.valor_centavos), 0) AS centavos
       FROM assinaturas_mp a JOIN pagamentos_mp p ON p.pagamento_id = (
         SELECT c.pagamento_id FROM pagamentos_mp c WHERE c.referencia = a.referencia
           AND c.status = 'approved' AND c.tipo = 'assinatura' AND c.pago_em IS NOT NULL
         ORDER BY c.pago_em DESC, c.pagamento_id DESC LIMIT 1)
       WHERE a.estado IN ('ativa', 'reativada') AND a.cancelada_em IS NULL
         AND COALESCE(a.proxima_cobranca, a.valido_ate) >= ?1
         AND COALESCE(a.proxima_cobranca, a.valido_ate) < ?2`, agora, limite),
  ])
  const [ativas, vitalicios, dinheiro, estornos, movimento, ltv, testes, downloads, sReceita, sNovos, sDownloads,
    celAssinantes, celDownloads, celTestes, vendas, previstas] = r.map(linhas)

  const mensais = ativas.filter((a) => a.modalidade === 'mensal').length
  const anuais = ativas.filter((a) => a.modalidade === 'anual').length
  const mrr = calcularMrr(ativas)
  const m = movimento[0] || {}
  const funil = {}
  for (const tipo of ['3', '7']) {
    const t = testes.find((x) => x.tipo === tipo) || { iniciados: 0, compraram: 0 }
    funil[tipo] = { iniciados: t.iniciados, compraram: t.compraram, conversao: percentual(t.compraram, t.iniciados),
      celular: celTestes.find((x) => x.tipo === tipo)?.n || 0 }
  }
  const l = ltv[0] || {}
  // Origem das assinaturas ativadas no período: o site manda a UTM no checkout desde 20/12/2026.
  // Antes disso (ou sem a coluna) a lista sai vazia em vez de derrubar a página.
  const origens = linhas(await q(`SELECT utm_source, utm_content, COUNT(*) AS assinaturas FROM assinaturas_mp
      WHERE ativada_em >= ?1 AND ativada_em < ?2 GROUP BY utm_source, utm_content ORDER BY assinaturas DESC LIMIT 50`, inicio, fim)
    .all().catch(() => ({ results: [] })))
    .map((o) => ({ fonte: rotuloFonte(o.utm_source, Boolean(o.utm_source)), criativo: o.utm_content || null, assinaturas: o.assinaturas }))
  return {
    origens,
    vendas_agora: vendasAgora(vendas, hoje, ontem),
    previsao: { ate, ...previstas[0] },
    assinantes: { ativos: ativas.length, mensais, anuais, vitalicios: vitalicios[0]?.n || 0, celular: celAssinantes[0]?.n || 0 },
    mrr,
    arpu: ativas.length ? Math.round(mrr / ativas.length) : 0,
    ltv: l.clientes ? Math.round(l.total / l.clientes) : 0,
    financeiro: { ...calcularFinanceiro({ receita: dinheiro[0]?.receita, liquido: dinheiro[0]?.liquido, estornos: estornos[0]?.estornos }), cobrancas: dinheiro[0]?.cobrancas || 0 },
    movimento: {
      novos: m.novos || 0,
      cancelados: m.cancelados || 0,
      churn: percentual(m.cancelados || 0, m.base_inicio || 0),
      dias_medios: m.dias_medios ? Math.round(m.dias_medios) : null,
    },
    testes: funil,
    downloads: downloads[0]?.n || 0,
    downloads_celular: celDownloads[0]?.n || 0,
    serie_receita: serie(periodo, agrupar, sReceita, true),
    serie_novos: serie(periodo, agrupar, sNovos),
    serie_downloads: serie(periodo, agrupar, sDownloads),
  }
}

export async function downloadsPalco(db, periodo, agrupar = 'dia') {
  const [porDia, porOrigem, mes] = (await db.batch([
    db.prepare('SELECT dia, SUM(total) AS valor FROM downloads_app WHERE dia >= ?1 AND dia <= ?2 GROUP BY dia').bind(periodo.de, periodo.ate),
    db.prepare(`SELECT origem, plataforma, SUM(total) AS total FROM downloads_app WHERE dia >= ?1 AND dia <= ?2
      GROUP BY origem, plataforma ORDER BY total DESC LIMIT 50`).bind(periodo.de, periodo.ate),
    db.prepare(`SELECT substr(dia, 1, 7) AS mes, SUM(total) AS total FROM downloads_app GROUP BY 1 ORDER BY 1 DESC LIMIT 24`),
  ])).map(linhas)
  return {
    total: porDia.reduce((t, l) => t + Number(l.valor), 0),
    serie: serie(periodo, agrupar, porDia),
    origens: porOrigem,
    meses: mes,
  }
}

const ESTADOS = ['pendente', 'ativa', 'reativada', 'pagamento_recusado', 'cancelada', 'pausada']

export async function listarAssinantes(db, { busca = '', estado = '', pagina = 1 }, agora = Math.floor(Date.now() / 1000)) {
  const filtros = []
  const valores = []
  // Filtros da lista (18/12/2026): checkout abandonado nunca ativou e não é assinante.
  if (estado === 'pagantes') filtros.push('a.ativada_em IS NOT NULL')
  else if (estado === 'tentativas') filtros.push('a.ativada_em IS NULL')
  else if (estado === 'ativa') filtros.push("a.estado IN ('ativa', 'reativada')")
  else if (estado === 'cancelada') filtros.push("a.estado = 'cancelada' AND a.ativada_em IS NOT NULL")
  else if (ESTADOS.includes(estado)) { filtros.push('a.estado = ?'); valores.push(estado) }
  if (busca.trim().length >= 2) { filtros.push("u.email LIKE ? ESCAPE '\\'"); valores.push('%' + busca.trim().toLowerCase().replace(/[\\%_]/g, '\\$&') + '%') }
  const onde = filtros.length ? 'WHERE ' + filtros.join(' AND ') : ''
  const base = `FROM assinaturas_mp a JOIN usuarios u ON u.id = a.usuario_id ${onde}`
  const [lista, total] = await db.batch([
    db.prepare(`SELECT a.referencia, u.email, a.modalidade, a.estado, a.criado_em, a.ativada_em, a.cancelada_em,
        a.proxima_cobranca, a.valido_ate, (a.valido_ate > ?) AS acesso_ativo,
        (SELECT COALESCE(SUM(c.valor_centavos), 0) FROM pagamentos_mp c WHERE c.referencia = a.referencia AND c.status = 'approved') AS total_pago,
        (SELECT COUNT(*) FROM aparelhos ap WHERE ap.usuario_id = a.usuario_id AND ap.liberado_em IS NULL) AS aparelhos,
        (SELECT COUNT(*) FROM aparelhos ap WHERE ap.usuario_id = a.usuario_id AND ap.liberado_em IS NULL
          AND ap.plataforma = 'android') AS aparelhos_celular,
        (SELECT MAX(dia) FROM uso_audio ua WHERE ua.usuario_id = a.usuario_id) AS ultimo_uso
      ${base} ORDER BY COALESCE(a.ativada_em, a.criado_em) DESC LIMIT ? OFFSET ?`)
      .bind(agora, ...valores, POR_PAGINA, (pagina - 1) * POR_PAGINA),
    db.prepare(`SELECT COUNT(*) AS n ${base}`).bind(...valores),
  ])
  return { assinantes: linhas(lista), total: linhas(total)[0]?.n || 0, pagina, porPagina: POR_PAGINA }
}

export async function listarCobrancas(db, periodo, pagina = 1) {
  const { inicio, fim } = periodoEmSegundos(periodo)
  const [lista, total] = await db.batch([
    db.prepare(`SELECT c.pagamento_id, c.tipo, c.modalidade, c.status, c.valor_centavos, c.liquido_centavos,
        COALESCE(c.pago_em, c.criado_em) AS em, u.email
      FROM pagamentos_mp c LEFT JOIN usuarios u ON u.id = c.usuario_id
      WHERE COALESCE(c.pago_em, c.criado_em) >= ?1 AND COALESCE(c.pago_em, c.criado_em) < ?2
      ORDER BY em DESC LIMIT ?3 OFFSET ?4`).bind(inicio, fim, POR_PAGINA, (pagina - 1) * POR_PAGINA),
    db.prepare(`SELECT COUNT(*) AS n FROM pagamentos_mp WHERE COALESCE(pago_em, criado_em) >= ?1
      AND COALESCE(pago_em, criado_em) < ?2`).bind(inicio, fim),
  ])
  return { cobrancas: linhas(lista), total: linhas(total)[0]?.n || 0, pagina, porPagina: POR_PAGINA }
}

// Leads dos testes. 3 dias = com conta (testes conta3) e sem conta (leads do app) juntos, porque
// nenhum é cliente ainda; 7 dias = testes conta7 (com pacote de VS). Compra cruzada pela conta
// ou, sem conta, pelo e-mail.
function sqlLeads(tipo) {
  const comConta = `SELECT l.nome, u.email, l.celular, l.consentimento_ofertas AS consentimento,
      t.inicio, t.fim, 'conta' AS forma, u.id AS usuario_id
    FROM testes t JOIN usuarios u ON u.id = t.usuario_id LEFT JOIN leads l ON l.usuario_id = t.usuario_id
    WHERE t.tipo = '${tipo === '7' ? 'conta7' : 'conta3'}'`
  const semConta = `SELECT l.nome, l.email, l.celular, l.consentimento_ofertas, l.inicio, l.fim, 'app',
      (SELECT u.id FROM usuarios u WHERE lower(u.email) = lower(l.email) LIMIT 1)
    FROM leads l WHERE l.origem = 'palco-teste-sem-conta'`
  return `WITH ${PAGANTES}, base AS (${comConta}${tipo === '3' ? ' UNION ALL ' + semConta : ''})
    SELECT *, comprou_em IS NOT NULL AS comprou FROM (
      SELECT b.*, (SELECT MIN(p.desde) FROM pagantes p
        WHERE p.usuario_id = b.usuario_id AND p.desde > b.inicio) AS comprou_em FROM base b)`
}

export async function listarLeadsTeste(db, { tipo, periodo, busca = '', pagina = 1, todos = false }) {
  if (tipo !== '3' && tipo !== '7') throw new Error('tipo de teste inválido')
  const { inicio, fim } = periodoEmSegundos(periodo)
  const filtros = ['inicio >= ?1 AND inicio < ?2']
  const valores = [inicio, fim]
  if (busca.trim().length >= 2) {
    const q = '%' + busca.trim().toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'
    filtros.push(`(lower(email) LIKE ?3 ESCAPE '\\' OR lower(nome) LIKE ?3 ESCAPE '\\' OR celular LIKE ?3 ESCAPE '\\')`)
    valores.push(q)
  }
  const sql = `SELECT * FROM (${sqlLeads(tipo)}) WHERE ${filtros.join(' AND ')}`
  const limite = todos ? '' : ` LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`
  const [lista, total] = await db.batch([
    db.prepare(sql + ' ORDER BY inicio DESC' + limite).bind(...valores),
    db.prepare(`SELECT COUNT(*) AS n, SUM(comprou) AS compraram FROM (${sql})`).bind(...valores),
  ])
  const t = linhas(total)[0] || {}
  return { leads: linhas(lista), total: t.n || 0, compraram: t.compraram || 0, pagina, porPagina: POR_PAGINA }
}

// Uso do app: músicas tocadas por dia e assinantes ativos parados há 7 dias ou mais.
export async function usoPalco(db, periodo, agrupar = 'dia', agora = Math.floor(Date.now() / 1000)) {
  const corte = new Date((agora - 3 * 3600 - 7 * 86400) * 1000).toISOString().slice(0, 10)
  const [porDia, parados] = (await db.batch([
    db.prepare(`SELECT dia, SUM(musicas) AS valor FROM uso_audio WHERE dia >= ?1 AND dia <= ?2 GROUP BY dia`)
      .bind(periodo.de, periodo.ate),
    db.prepare(`SELECT u.email, a.modalidade, (SELECT MAX(dia) FROM uso_audio ua WHERE ua.usuario_id = a.usuario_id) AS ultimo_uso
      FROM assinaturas_mp a JOIN usuarios u ON u.id = a.usuario_id
      WHERE a.estado IN ('ativa', 'reativada') AND a.valido_ate > ?1
        AND COALESCE((SELECT MAX(dia) FROM uso_audio ua WHERE ua.usuario_id = a.usuario_id), '') < ?2
      ORDER BY ultimo_uso LIMIT 100`).bind(agora, corte),
  ])).map(linhas)
  return { musicas: porDia.reduce((t, l) => t + Number(l.valor), 0), serie: serie(periodo, agrupar, porDia), parados }
}
