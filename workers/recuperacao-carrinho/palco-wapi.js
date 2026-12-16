import { configuracaoWapi, enviarTextoWapi } from '../../lib/whatsapp-wapi.js'
import { telefoneSemPais } from '../../lib/whatsapp-meta.js'
import { sequenciaDoEnvio, textoPalco } from '../../lib/wapi-mensagens.js'
import { dentroDoHorario, paraSql } from '../../lib/whatsapp-sequencia.js'
import { cabe, adiar } from './orcamento.js'

const linhas = (r) => Array.isArray(r?.results) ? r.results : []
const DIA = 86400
const ativo = (env, etapa) => etapa === 'pos_compra' ? env.WAPI_POS_COMPRA === '1' : env.WAPI_PALCO_TESTE === '1'
export const telefoneValido = (valor) => /^[1-9][0-9]9[0-9]{8}$/.test(telefoneSemPais(valor))

export function deveEnviarPalco(item, etapa, agora = Math.floor(Date.now() / 1000)) {
  if (item.assinou || !telefoneValido(item.telefone)) return false
  // Janelas fechadas: ligar a frente não alcança quem comprou ou testou há muito tempo.
  if (etapa === 'pos_compra') return !item.iniciou_teste && agora >= item.em + 3 * DIA && agora < item.em + 10 * DIA
  if (etapa === 'teste_ultimo_dia') return agora >= item.fim - DIA && agora < item.fim
  if (etapa === 'teste_terminou') return agora >= item.fim + 3 * DIA && agora < item.fim + 7 * DIA
  return false
}

async function contato(db, email) {
  const r = await db.prepare(`SELECT nome, telefone FROM (
    SELECT nome, telefone, pago_em AS em FROM carrinhos WHERE email = ? AND status = 'pago' AND teste = 0
    UNION ALL SELECT nome, whatsapp, consentimento_em FROM leads WHERE email = ? AND consentimento = 1
    UNION ALL SELECT c.nome, ca.telefone, c.criado_em FROM clientes c JOIN carrinhos ca ON ca.email = c.email WHERE c.email = ?
  ) WHERE telefone IS NOT NULL AND telefone <> '' ORDER BY em DESC LIMIT 10`).bind(email, email, email).all()
  return linhas(r).find((p) => telefoneValido(p.telefone)) || {}
}

async function candidatosCompra(db, corte, inicio) {
  return linhas(await db.prepare(`SELECT c.id, c.email, c.nome, c.telefone, unixepoch(c.pago_em) AS em
    FROM carrinhos c WHERE c.status = 'pago' AND c.teste = 0 AND c.pago_em <= ? AND c.pago_em >= ?
    AND NOT EXISTS (SELECT 1 FROM wapi_robo_envios e WHERE e.origem = 'compra' AND e.origem_id = c.email AND e.etapa = 'pos_compra')
    ORDER BY c.pago_em DESC LIMIT 100`).bind(corte, inicio).all())
}

async function candidatosTeste(db, agora) {
  return linhas(await db.prepare(`SELECT t.usuario_id, u.email, t.inicio, t.fim, t.tipo,
      (SELECT l.nome FROM leads l WHERE l.usuario_id = t.usuario_id ORDER BY l.inicio DESC LIMIT 1) AS nome,
      (SELECT l.celular FROM leads l WHERE l.usuario_id = t.usuario_id ORDER BY l.inicio DESC LIMIT 1) AS telefone
    FROM testes t JOIN usuarios u ON u.id = t.usuario_id
    WHERE t.tipo IN ('conta3', 'conta7') AND t.fim >= ? AND t.fim <= ?
    UNION ALL SELECT NULL, l.email, l.inicio, l.fim, 'sem_conta', l.nome, l.celular
    FROM leads l WHERE l.origem = 'palco-teste-sem-conta' AND l.fim >= ? AND l.fim <= ?
    ORDER BY fim DESC LIMIT 100`).bind(agora - 30 * DIA, agora + DIA, agora - 30 * DIA, agora + DIA).all())
}

async function assinou(db, email, usuarioId) {
  const r = await db.prepare(`SELECT 1 AS sim FROM usuarios u WHERE lower(u.email) = lower(?)
    AND (? IS NULL OR u.id = ?)
    AND (EXISTS (SELECT 1 FROM pagamentos_mp p WHERE p.usuario_id = u.id AND p.status = 'approved')
      OR EXISTS (SELECT 1 FROM assinaturas_mp a WHERE a.usuario_id = u.id AND a.ativada_em IS NOT NULL))
    LIMIT 1`).bind(email, usuarioId ?? null, usuarioId ?? null).first()
  return Boolean(r)
}

async function iniciouTeste(db, email) {
  const r = await db.prepare(`SELECT 1 AS sim FROM usuarios u WHERE lower(u.email) = lower(?)
    AND EXISTS (SELECT 1 FROM testes t WHERE t.usuario_id = u.id) LIMIT 1`).bind(email).first()
  return Boolean(r)
}

export async function enviarPalco(env, item, etapa, agora, fetchImpl, logger, conexaoWapi = null) {
  const db = env.DB
  const numero = telefoneSemPais(item.telefone)
  const origem = etapa === 'pos_compra' ? 'compra' : 'teste'
  const origemId = String(etapa === 'pos_compra' ? item.email : `${item.usuario_id || item.email}:${item.inicio}`)
  const texto = textoPalco(etapa, item.nome)
  const reserva = await db.prepare(`INSERT OR IGNORE INTO wapi_robo_envios (origem, origem_id, etapa, telefone, estado)
    SELECT ?, ?, ?, ?, 'reservado' WHERE NOT EXISTS
      (SELECT 1 FROM wapi_descadastros WHERE telefone = ? AND sequencia IN (?, 'todas'))
      AND (SELECT estado FROM whatsapp_estado WHERE id = 1) = 'ativo'`)
    .bind(origem, origemId, etapa, numero, numero, sequenciaDoEnvio(etapa)).run()
  if (!reserva.meta?.changes) return false
  try {
    const id = await enviarTextoWapi(env, { telefone: numero, texto }, fetchImpl, conexaoWapi)
    // Após aceitação, nunca apagar a reserva, mesmo se o registro falhar.
    try {
      await db.prepare(`UPDATE wapi_robo_envios SET estado = 'enviado', enviado_em = ?, wapi_msg_id = ?
        WHERE origem = ? AND origem_id = ? AND etapa = ?`).bind(paraSql(agora), id, origem, origemId, etapa).run()
      await db.prepare(`INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, direcao, tipo, texto, enviado_por)
        VALUES (?, ?, 'saida', 'text', ?, ?)`).bind(id || null, numero, texto, `robo:${etapa}`).run()
    } catch (erro) { logger.error('Palco W-API enviado sem recibo:', erro) }
    return true
  } catch (erro) {
    // Timeout pode significar envio aceito. Mantém a reserva para impedir duplicação.
    if (erro.status && erro.status >= 400) {
      await db.prepare(`DELETE FROM wapi_robo_envios WHERE origem = ? AND origem_id = ? AND etapa = ? AND estado = 'reservado'`)
        .bind(origem, origemId, etapa).run()
    } else {
      await db.prepare(`UPDATE wapi_robo_envios SET estado = 'incerto' WHERE origem = ? AND origem_id = ? AND etapa = ?`)
        .bind(origem, origemId, etapa).run()
    }
    logger.error(`Palco W-API ${etapa}:`, erro?.message || erro)
    return false
  }
}

export async function executarPalcoWapi(env, opcoes = {}) {
  const resultado = { enviados: 0 }
  if (opcoes.conexaoWapi?.conectado === false) return resultado
  if (!configuracaoWapi(env).pronto || (!ativo(env, 'pos_compra') && !ativo(env, 'teste_ultimo_dia'))) return resultado
  const agora = new Date(opcoes.agora || new Date())
  if (!dentroDoHorario(agora) || !env.DB || !env.PALCO_DB) return resultado
  const estado = await env.DB.prepare('SELECT estado FROM whatsapp_estado WHERE id = 1').first()
  if (estado?.estado !== 'ativo') return resultado
  const limite = Math.min(20, Math.max(0, Number(env.WAPI_LIMITE_RODADA) || 0))
  const fetchImpl = opcoes.fetchImpl || globalThis.fetch
  const logger = opcoes.logger || console
  const segundos = Math.floor(agora.getTime() / 1000)
  const itens = []
  if (ativo(env, 'pos_compra') && cabe(env.DB, 1)) {
    for (const c of await candidatosCompra(env.DB, paraSql(new Date(agora.getTime() - 3 * DIA * 1000)), paraSql(new Date(agora.getTime() - 10 * DIA * 1000)))) itens.push({ ...c, etapa: 'pos_compra' })
  }
  if (ativo(env, 'teste_ultimo_dia')) {
    for (const t of await candidatosTeste(env.PALCO_DB, segundos)) {
      const etapa = segundos < t.fim ? 'teste_ultimo_dia' : 'teste_terminou'
      itens.push({ ...t, etapa })
    }
  }
  for (const item of itens) {
    if ((opcoes.wapiEnviados || 0) >= limite) break
    if (!cabe(env.DB, 5)) { adiar(env.DB, 'palco_wapi', 1); break }
    const pessoa = telefoneValido(item.telefone) ? item : { ...item, ...await contato(env.DB, item.email) }
    const assinante = await assinou(env.PALCO_DB, item.email, item.usuario_id)
    const iniciou = item.etapa === 'pos_compra' ? await iniciouTeste(env.PALCO_DB, item.email) : false
    if (!deveEnviarPalco({ ...pessoa, assinou: assinante, iniciou_teste: iniciou }, item.etapa, segundos)) continue
    if (await enviarPalco(env, pessoa, item.etapa, agora, fetchImpl, logger, opcoes.conexaoWapi)) {
      resultado.enviados += 1
      opcoes.wapiEnviados = (opcoes.wapiEnviados || 0) + 1
    }
  }
  return resultado
}
