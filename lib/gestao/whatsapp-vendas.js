import { isoUtc } from './clientes.js'

// Caixa do WhatsApp de vendas (W-API) na gestão. Separada do suporte (whatsapp.js / API da Meta).

export async function listarConversasVendas(db) {
  const r = await db.prepare(`SELECT telefone, MAX(criado_em) AS ultima_em,
      MAX(CASE WHEN direcao = 'entrada' THEN criado_em END) AS ultima_entrada_em,
      SUM(CASE WHEN direcao = 'entrada' AND lida_em IS NULL THEN 1 ELSE 0 END) AS nao_lidas,
      MAX(CASE WHEN direcao = 'entrada' AND lida_em = '' THEN 1 ELSE 0 END) AS marcada_nao_lida
    FROM wapi_mensagens GROUP BY telefone ORDER BY ultima_em DESC LIMIT 50`).all()
  const conversas = r.results || []
  if (!conversas.length) return []
  const telefones = conversas.map((c) => c.telefone)
  const marcas = telefones.map(() => '?').join(', ')
  const [mensagens, carrinhos, compras, leads] = await Promise.all([
    db.prepare(`SELECT id, telefone, direcao, texto, nome_perfil, criado_em, enviado_por FROM (
      SELECT m.*, ROW_NUMBER() OVER (PARTITION BY telefone ORDER BY criado_em DESC, id DESC) AS ordem
      FROM wapi_mensagens m WHERE telefone IN (${marcas})) WHERE ordem <= 30 ORDER BY criado_em, id`).bind(...telefones).all(),
    db.prepare(`SELECT telefone, nome, email FROM (SELECT telefone, nome, email,
      ROW_NUMBER() OVER (PARTITION BY telefone ORDER BY criado_em DESC, id DESC) AS ordem
      FROM carrinhos WHERE telefone IN (${marcas})) WHERE ordem = 1`).bind(...telefones).all(),
    db.prepare(`SELECT telefone, nome, email FROM (SELECT ca.telefone, cl.nome, cl.email,
      ROW_NUMBER() OVER (PARTITION BY ca.telefone ORDER BY co.id DESC) AS ordem
      FROM compras co JOIN clientes cl ON cl.id = co.cliente_id
      JOIN carrinhos ca ON ca.email = cl.email
      WHERE co.status = 'pago' AND ca.telefone IN (${marcas})) WHERE ordem = 1`).bind(...telefones).all(),
    db.prepare(`SELECT whatsapp AS telefone, nome, email FROM (SELECT whatsapp, nome, email,
      ROW_NUMBER() OVER (PARTITION BY whatsapp ORDER BY id DESC) AS ordem
      FROM leads WHERE whatsapp IN (${marcas})) WHERE ordem = 1`).bind(...telefones).all(),
  ])
  const porTelefone = new Map(telefones.map((t) => [t, []]))
  const perfis = new Map()
  for (const m of mensagens.results || []) {
    porTelefone.get(m.telefone)?.push({ id: m.id, direcao: m.direcao, texto: m.texto,
      enviado_por: m.enviado_por || null, em: isoUtc(m.criado_em), midia: null, modelo: null, status: null })
    if (m.direcao === 'entrada' && m.nome_perfil) perfis.set(m.telefone, m.nome_perfil)
  }
  const contatos = new Map()
  for (const lista of [leads.results || [], carrinhos.results || [], compras.results || []]) {
    for (const pessoa of lista) contatos.set(pessoa.telefone, pessoa)
  }
  return conversas.map((c) => {
    const pessoa = contatos.get(c.telefone)
    return { telefone: c.telefone, nome: pessoa?.nome || perfis.get(c.telefone) || null,
      nome_perfil: perfis.get(c.telefone) || null, email: pessoa?.email || null,
      ultima_em: isoUtc(c.ultima_em), ultima_entrada_em: isoUtc(c.ultima_entrada_em),
      janela_aberta: true, nao_lidas: Number(c.nao_lidas || 0),
      marcada_nao_lida: Boolean(c.marcada_nao_lida), mensagens: porTelefone.get(c.telefone) || [] }
  })
}

export async function totaisVendas(db) {
  const r = await db.prepare(`SELECT COUNT(DISTINCT telefone) AS conversas,
    SUM(CASE WHEN direcao = 'entrada' AND lida_em IS NULL THEN 1 ELSE 0 END) AS nao_lidas,
    SUM(CASE WHEN direcao = 'saida' THEN 1 ELSE 0 END) AS enviadas FROM wapi_mensagens LIMIT 1`).first()
  return { conversas: Number(r?.conversas || 0), nao_lidas: Number(r?.nao_lidas || 0), enviadas: Number(r?.enviadas || 0) }
}

export function marcarLidaVendas(db, telefone) {
  return db.prepare(`UPDATE wapi_mensagens SET lida_em = datetime('now')
    WHERE telefone = ? AND direcao = 'entrada' AND (lida_em IS NULL OR lida_em = '')`).bind(telefone).run()
}

// lida_em vazio = a gestão marcou como não lida de propósito (NULL = nunca aberta).
export function marcarNaoLidaVendas(db, telefone) {
  return db.prepare(`UPDATE wapi_mensagens SET lida_em = '' WHERE id =
    (SELECT id FROM wapi_mensagens WHERE telefone = ? AND direcao = 'entrada'
      ORDER BY criado_em DESC, id DESC LIMIT 1)`).bind(telefone).run()
}

export async function contarNaoLidasVendas(db) {
  const r = await db.prepare(`SELECT COUNT(DISTINCT m.telefone) AS n FROM wapi_mensagens m
    WHERE m.direcao = 'entrada' AND (m.lida_em = '' OR m.lida_em IS NULL AND m.id =
      (SELECT u.id FROM wapi_mensagens u WHERE u.telefone = m.telefone
        ORDER BY u.criado_em DESC, u.id DESC LIMIT 1))`).first()
  return Number(r?.n || 0)
}

export function gravarSaidaVendas(db, { wapiMsgId, telefone, texto, quem }) {
  return db.prepare(`INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, direcao, tipo, texto, enviado_por)
    VALUES (?, ?, 'saida', 'text', ?, ?)`).bind(wapiMsgId || null, telefone, texto, quem || null).run()
}
