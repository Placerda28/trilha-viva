import { isoUtc } from './clientes.js'

const FRENTES = [
  { id: 'leads', nome: 'Funil VS grátis', descadastro: 'leads' },
  { id: 'pos_compra', nome: 'Pós-compra do Palco', descadastro: 'palco_pos_compra' },
  { id: 'palco_teste', nome: 'Teste do Palco', descadastro: 'palco_teste' },
  { id: 'acesso_liberado', nome: 'Acesso liberado', descadastro: 'compra' },
]

// Reservas do Palco são a fonte do estado; as mensagens são a fonte dos outros envios.
const ENVIOS = `SELECT CASE
    WHEN enviado_por IN ('robo:lead_vs_1', 'robo:lead_vs_2', 'robo:lead_vs_3', 'robo:lead_vs_4') THEN 'leads'
    WHEN enviado_por = 'robo:acesso_liberado' THEN 'acesso_liberado'
  END AS frente, telefone, criado_em AS em FROM wapi_mensagens
  WHERE enviado_por IN ('robo:lead_vs_1', 'robo:lead_vs_2', 'robo:lead_vs_3', 'robo:lead_vs_4', 'robo:acesso_liberado')
  UNION ALL SELECT CASE WHEN etapa = 'pos_compra' THEN 'pos_compra' ELSE 'palco_teste' END,
    telefone, enviado_em FROM wapi_robo_envios
    WHERE estado = 'enviado' AND etapa IN ('pos_compra', 'teste_ultimo_dia', 'teste_terminou')`

export async function consultarSequenciasVendas(db) {
  const [envios, reservas, descadastros, ultimos] = await Promise.all([
    db.prepare(`SELECT frente, COUNT(*) AS total,
      SUM(CASE WHEN em >= datetime('now', '-3 hours', 'start of day', '+3 hours') THEN 1 ELSE 0 END) AS hoje,
      SUM(CASE WHEN em >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS sete_dias
      FROM (${ENVIOS}) GROUP BY frente`).all(),
    db.prepare(`SELECT CASE WHEN etapa = 'pos_compra' THEN 'pos_compra' ELSE 'palco_teste' END AS frente,
      estado, COUNT(*) AS total FROM wapi_robo_envios
      WHERE etapa IN ('pos_compra', 'teste_ultimo_dia', 'teste_terminou')
      GROUP BY frente, estado`).all(),
    db.prepare(`WITH frentes(frente, sequencia) AS (VALUES
      ('leads', 'leads'), ('pos_compra', 'palco_pos_compra'),
      ('palco_teste', 'palco_teste'), ('acesso_liberado', 'compra'))
      SELECT f.frente, COUNT(DISTINCT d.telefone) AS total FROM frentes f
      LEFT JOIN wapi_descadastros d ON d.sequencia IN (f.sequencia, 'todas')
      GROUP BY f.frente`).all(),
    db.prepare(`SELECT frente, telefone, em FROM (
      SELECT frente, telefone, em, ROW_NUMBER() OVER (PARTITION BY frente ORDER BY em DESC) AS ordem
      FROM (${ENVIOS})) WHERE ordem = 1`).all(),
  ])
  const porFrente = new Map(FRENTES.map((f) => [f.id, { ...f, hoje: 0, sete_dias: 0, total: 0,
    reservas: { enviado: 0, incerto: 0, reservado: 0 }, descadastros: 0, ultimo: null }]))
  for (const r of envios.results || []) Object.assign(porFrente.get(r.frente), {
    hoje: Number(r.hoje || 0), sete_dias: Number(r.sete_dias || 0), total: Number(r.total || 0),
  })
  for (const r of reservas.results || []) {
    const frente = porFrente.get(r.frente)
    if (frente && r.estado in frente.reservas) frente.reservas[r.estado] = Number(r.total || 0)
  }
  for (const r of descadastros.results || []) {
    const frente = porFrente.get(r.frente)
    if (frente) frente.descadastros = Number(r.total || 0)
  }
  for (const r of ultimos.results || []) {
    const frente = porFrente.get(r.frente)
    if (frente) frente.ultimo = { telefone: r.telefone, em: isoUtc(r.em) }
  }
  return [...porFrente.values()]
}

export async function lerRodadaWapi(db) {
  const r = await db.prepare(`SELECT leads, pos_compra, palco_teste, limite_rodada, rodada_em,
    desconectado_desde, (SELECT COUNT(*) FROM wapi_acessos_pendentes WHERE estado = 'pendente') AS acessos_pendentes
    FROM wapi_estado_rodada WHERE id = 1`).first()
  return r ? { leads: Boolean(r.leads), pos_compra: Boolean(r.pos_compra), palco_teste: Boolean(r.palco_teste),
    limite_rodada: Number(r.limite_rodada), rodada_em: isoUtc(r.rodada_em),
    desconectado_desde: isoUtc(r.desconectado_desde), acessos_pendentes: Number(r.acessos_pendentes || 0) } : null
}
