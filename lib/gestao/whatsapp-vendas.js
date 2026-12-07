// Caixa do WhatsApp de vendas (W-API) na gestão. Separada do suporte (whatsapp.js / API da Meta).

export async function listarConversasVendas(db) {
  const r = await db.prepare(`SELECT telefone,
      MAX(nome_perfil) AS nome,
      MAX(criado_em) AS ultima_em,
      (SELECT texto FROM wapi_mensagens u WHERE u.telefone = m.telefone ORDER BY u.criado_em DESC, u.id DESC LIMIT 1) AS ultima,
      SUM(CASE WHEN direcao = 'entrada' AND lida_em IS NULL THEN 1 ELSE 0 END) AS nao_lidas
    FROM wapi_mensagens m GROUP BY telefone ORDER BY ultima_em DESC LIMIT 200`).all()
  return r.results || []
}

export async function mensagensVendas(db, telefone) {
  const [lista] = await db.batch([
    db.prepare(`SELECT id, direcao, tipo, texto, criado_em, enviado_por FROM wapi_mensagens
      WHERE telefone = ? ORDER BY criado_em, id LIMIT 500`).bind(telefone),
    db.prepare(`UPDATE wapi_mensagens SET lida_em = datetime('now')
      WHERE telefone = ? AND direcao = 'entrada' AND lida_em IS NULL`).bind(telefone),
  ])
  return lista.results || []
}

export async function contarNaoLidasVendas(db) {
  const r = await db.prepare(`SELECT COUNT(DISTINCT telefone) AS n FROM wapi_mensagens
    WHERE direcao = 'entrada' AND lida_em IS NULL`).first()
  return Number(r?.n || 0)
}

export function gravarSaidaVendas(db, { wapiMsgId, telefone, texto, quem }) {
  return db.prepare(`INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, direcao, tipo, texto, enviado_por)
    VALUES (?, ?, 'saida', 'text', ?, ?)`).bind(wapiMsgId || null, telefone, texto, quem || null).run()
}
