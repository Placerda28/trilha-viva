import { calcularFinanceiro, calcularMrr, percentual, periodoEmSegundos, serie } from './palco-metricas.js'

// Leitura do D1 do Palco (`palco-app`) direto pela gestão, pelo binding PALCO_DB do Worker do site.
// Só leitura: o que muda dados do Palco vai ao Worker dele (lib/gestao/palco-rota.js).

export const POR_PAGINA = 25
const DIA_BR = "date(%s - 10800, 'unixepoch')"
const dia = (coluna) => DIA_BR.replace('%s', coluna)

// Quem já pagou alguma vez (assinatura ativada, cobrança aprovada ou vitalício pago).
const PAGANTES = `pagantes AS (
  SELECT usuario_id, MIN(pago_em) AS desde FROM pagamentos_mp
    WHERE status = 'approved' AND usuario_id IS NOT NULL GROUP BY usuario_id
  UNION ALL SELECT usuario_id, ativada_em FROM assinaturas_mp WHERE ativada_em IS NOT NULL
  UNION ALL SELECT usuario_id, NULL FROM compras_acervo_mp WHERE pagamento_id IS NOT NULL
), pagou AS (SELECT usuario_id, MIN(desde) AS desde FROM pagantes GROUP BY usuario_id)`

const linhas = (r) => (Array.isArray(r?.results) ? r.results : [])

// Assinaturas sem as contas de teste. Uma cobrança aprovada já vale como ativação: se o evento de
// recorrência do Mercado Pago não chegou, a linha fica 'pendente' mesmo paga (visto em 12/12/2026).
// Acesso pago = última cobrança + o período do plano. `fora` = ids de usuários de teste (inteiros do banco).
const assinaturasReais = (fora) => `assin AS (
  SELECT a.*, pg.primeiro, pg.ultimo, pg.valor_centavos,
    COALESCE(a.ativada_em, pg.primeiro) AS ativada,
    CASE WHEN a.estado IN ('ativa', 'reativada') THEN a.valido_ate
      WHEN a.estado = 'pendente' AND pg.ultimo IS NOT NULL
        THEN pg.ultimo + (CASE a.modalidade WHEN 'anual' THEN 366 ELSE 31 END) * 86400 END AS acesso_ate
  FROM assinaturas_mp a LEFT JOIN (
    SELECT referencia, MIN(pago_em) AS primeiro, MAX(pago_em) AS ultimo,
      (SELECT c2.valor_centavos FROM pagamentos_mp c2 WHERE c2.referencia = c.referencia AND c2.status = 'approved'
        ORDER BY c2.pago_em DESC LIMIT 1) AS valor_centavos
    FROM pagamentos_mp c WHERE status = 'approved' AND referencia IS NOT NULL GROUP BY referencia
  ) pg ON pg.referencia = a.referencia
  WHERE a.usuario_id NOT IN (${fora}))`

// Ids dos usuários do Palco cujos e-mails estão em contatos_teste do site.
async function usuariosTeste(db, emails) {
  const lista = [...new Set(emails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))]
  if (!lista.length) return []
  const r = await db.prepare('SELECT id FROM usuarios WHERE lower(email) IN (SELECT value FROM json_each(?1))')
    .bind(JSON.stringify(lista)).all()
  return linhas(r).map((l) => Number(l.id)).filter(Number.isSafeInteger)
}

export async function resumoPalco(db, periodo, agrupar = 'dia', agora = Math.floor(Date.now() / 1000), emailsTeste = []) {
  const { inicio, fim } = periodoEmSegundos(periodo)
  const q = (sql, ...v) => db.prepare(sql).bind(...v)
  const ids = await usuariosTeste(db, emailsTeste)
  const fora = ids.length ? ids.join(', ') : '0'
  const real = (coluna) => `COALESCE(${coluna}, 0) NOT IN (${fora})`
  const emailsFora = JSON.stringify(emailsTeste.map((e) => String(e).trim().toLowerCase()))
  const r = await db.batch([
    // 0: assinaturas com acesso pago agora e o valor da última cobrança aprovada
    q(`WITH ${assinaturasReais(fora)} SELECT modalidade, valor_centavos FROM assin WHERE acesso_ate > ?1`, agora),
    // 1: vitalícios pagos sem estorno
    q(`SELECT COUNT(*) AS n FROM compras_acervo_mp c WHERE c.pagamento_id IS NOT NULL AND ${real('c.usuario_id')}
       AND NOT EXISTS (SELECT 1 FROM estornos_acervo_mp e WHERE e.referencia = c.referencia)`),
    // 2: dinheiro no período
    q(`SELECT COALESCE(SUM(CASE WHEN status = 'approved' THEN valor_centavos END), 0) AS receita,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN COALESCE(liquido_centavos, valor_centavos) END), 0) AS liquido,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) AS cobrancas
       FROM pagamentos_mp WHERE pago_em >= ?1 AND pago_em < ?2 AND ${real('usuario_id')}`, inicio, fim),
    q(`SELECT COALESCE(SUM(valor_centavos), 0) AS estornos FROM pagamentos_mp
       WHERE status IN ('refunded', 'charged_back') AND atualizado_em >= ?1 AND atualizado_em < ?2 AND ${real('usuario_id')}`, inicio, fim),
    // 4: entradas, saídas e base no começo do período. Checkout abandonado (nunca ativado) não é cancelamento.
    q(`WITH ${assinaturasReais(fora)}
       SELECT COUNT(CASE WHEN ativada >= ?1 AND ativada < ?2 THEN 1 END) AS novos,
        COUNT(CASE WHEN ativada IS NOT NULL AND cancelada_em >= ?1 AND cancelada_em < ?2 THEN 1 END) AS cancelados,
        COUNT(CASE WHEN ativada < ?1 AND (cancelada_em IS NULL OR cancelada_em >= ?1) THEN 1 END) AS base_inicio,
        AVG(CASE WHEN ativada IS NOT NULL THEN (COALESCE(cancelada_em, ?3) - ativada) / 86400.0 END) AS dias_medios
       FROM assin`, inicio, fim, agora),
    // 5: LTV (todo o histórico)
    q(`SELECT COALESCE(SUM(COALESCE(liquido_centavos, valor_centavos)), 0) AS total,
        COUNT(DISTINCT usuario_id) AS clientes FROM pagamentos_mp WHERE status = 'approved' AND ${real('usuario_id')}`),
    // 6: funil dos testes que começaram no período
    q(`WITH ${PAGANTES}, testes_periodo AS (
         SELECT '7' AS tipo, t.usuario_id FROM testes t WHERE t.tipo = 'conta7' AND t.inicio >= ?1 AND t.inicio < ?2
         UNION ALL SELECT '3', t.usuario_id FROM testes t WHERE t.tipo = 'conta3' AND t.inicio >= ?1 AND t.inicio < ?2
         UNION ALL SELECT '3', u.id FROM leads l LEFT JOIN usuarios u ON lower(u.email) = lower(l.email)
           WHERE l.origem = 'palco-teste-sem-conta' AND l.inicio >= ?1 AND l.inicio < ?2
             AND lower(l.email) NOT IN (SELECT value FROM json_each(?3)))
       SELECT tipo, COUNT(*) AS iniciados,
         COUNT(CASE WHEN p.usuario_id IS NOT NULL THEN 1 END) AS compraram
       FROM testes_periodo tp LEFT JOIN pagou p ON p.usuario_id = tp.usuario_id
       WHERE ${real('tp.usuario_id')} GROUP BY tipo`, inicio, fim, emailsFora),
    // 7: downloads do app no período
    q(`SELECT COALESCE(SUM(total), 0) AS n FROM downloads_app WHERE dia >= ?1 AND dia <= ?2`, periodo.de, periodo.ate),
    // 8-10: séries diárias
    q(`SELECT ${dia('pago_em')} AS dia, SUM(valor_centavos) AS valor FROM pagamentos_mp
       WHERE status = 'approved' AND pago_em >= ?1 AND pago_em < ?2 AND ${real('usuario_id')} GROUP BY 1`, inicio, fim),
    q(`WITH ${assinaturasReais(fora)} SELECT ${dia('ativada')} AS dia, COUNT(*) AS valor FROM assin
       WHERE ativada >= ?1 AND ativada < ?2 GROUP BY 1`, inicio, fim),
    q(`SELECT dia, SUM(total) AS valor FROM downloads_app WHERE dia >= ?1 AND dia <= ?2 GROUP BY dia`, periodo.de, periodo.ate),
  ])
  const [ativas, vitalicios, dinheiro, estornos, movimento, ltv, testes, downloads, sReceita, sNovos, sDownloads] = r.map(linhas)

  const mensais = ativas.filter((a) => a.modalidade === 'mensal').length
  const anuais = ativas.filter((a) => a.modalidade === 'anual').length
  const mrr = calcularMrr(ativas)
  const m = movimento[0] || {}
  const funil = {}
  for (const tipo of ['3', '7']) {
    const t = testes.find((x) => x.tipo === tipo) || { iniciados: 0, compraram: 0 }
    funil[tipo] = { iniciados: t.iniciados, compraram: t.compraram, conversao: percentual(t.compraram, t.iniciados) }
  }
  const l = ltv[0] || {}
  return {
    assinantes: { ativos: ativas.length, mensais, anuais, vitalicios: vitalicios[0]?.n || 0 },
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
  if (ESTADOS.includes(estado)) { filtros.push('a.estado = ?'); valores.push(estado) }
  if (busca.trim().length >= 2) { filtros.push("u.email LIKE ? ESCAPE '\\'"); valores.push('%' + busca.trim().toLowerCase().replace(/[\\%_]/g, '\\$&') + '%') }
  const onde = filtros.length ? 'WHERE ' + filtros.join(' AND ') : ''
  const base = `FROM assinaturas_mp a JOIN usuarios u ON u.id = a.usuario_id ${onde}`
  const [lista, total] = await db.batch([
    db.prepare(`SELECT a.referencia, u.email, a.modalidade, a.estado, a.criado_em, a.ativada_em, a.cancelada_em,
        a.proxima_cobranca, a.valido_ate, (a.valido_ate > ?) AS acesso_ativo,
        (SELECT COALESCE(SUM(c.valor_centavos), 0) FROM pagamentos_mp c WHERE c.referencia = a.referencia AND c.status = 'approved') AS total_pago,
        (SELECT COUNT(*) FROM aparelhos ap WHERE ap.usuario_id = a.usuario_id AND ap.liberado_em IS NULL) AS aparelhos,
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
    SELECT b.nome, b.email, b.celular, b.consentimento, b.inicio, b.fim, b.forma,
      p.usuario_id IS NOT NULL AS comprou, p.desde AS comprou_em
    FROM base b LEFT JOIN pagou p ON p.usuario_id = b.usuario_id`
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
