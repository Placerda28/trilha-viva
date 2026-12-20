import { timingSafeEqual } from 'node:crypto'
import { getDB, getEnv } from '@/lib/d1'
import { configuracaoWapi, mensagemDoWebhook, EVENTOS_MENSAGEM } from '@/lib/whatsapp-wapi'
import { pediuParaSair, sequenciaDoEnvio } from '@/lib/wapi-mensagens'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Webhook do WhatsApp de vendas (W-API). A W-API não assina o aviso, então a URL configurada
// na instância leva a chave: https://trilhaviva.org/api/whatsapp-wapi?chave=<WAPI_WEBHOOK_CHAVE>.
// Desligado (WAPI_ATIVO != "1") ou chave errada: 404, como uma rota que não existe.

const nada = () => new Response('Not Found', { status: 404 })

function mesmaChave(a, b) {
  const x = Buffer.from(String(a || ''))
  const y = Buffer.from(String(b || ''))
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y)
}

export async function POST(req) {
  const env = getEnv()
  const config = configuracaoWapi({ ...process.env, ...env })
  if (!config.pronto || !mesmaChave(req.nextUrl.searchParams.get('chave'), config.chaveWebhook)) return nada()

  const corpo = await req.json().catch(() => null)
  if (corpo?.event && !EVENTOS_MENSAGEM.has(corpo.event)) return Response.json({ ok: true })
  const msg = mensagemDoWebhook(corpo, config.instancia)
  if (!msg) return Response.json({ ok: true })

  const db = getDB()
  if (!db) return Response.json({ ok: false }, { status: 503 })
  // Guarda lid → telefone de quem escreveu, para achar o número das mensagens enviadas pelo celular.
  if (msg.lid && msg.telefone) {
    await db.prepare(`INSERT INTO wapi_lids (lid, telefone) VALUES (?, ?)
      ON CONFLICT(lid) DO UPDATE SET telefone = excluded.telefone, atualizado_em = datetime('now')`)
      .bind(msg.lid, msg.telefone).run().catch(() => {})
  }
  if (!msg.telefone) {
    const conhecido = await db.prepare('SELECT telefone FROM wapi_lids WHERE lid = ?').bind(msg.lid).first().catch(() => null)
    if (!conhecido?.telefone) return Response.json({ ok: true })
    msg.telefone = conhecido.telefone
  }
  await db.prepare(`INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, nome_perfil, direcao, tipo, texto, enviado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(msg.wapi_msg_id, msg.telefone, msg.nome_perfil, msg.direcao, msg.tipo, msg.texto, msg.direcao === 'saida' ? 'celular' : null)
    .run()
  if (msg.direcao === 'entrada' && msg.tipo === 'text' && pediuParaSair(msg.texto)) {
    const ultima = await db.prepare(`SELECT enviado_por FROM wapi_mensagens WHERE telefone = ? AND direcao = 'saida'
      AND enviado_por LIKE 'robo:%' ORDER BY criado_em DESC, id DESC LIMIT 1`).bind(msg.telefone).first()
    await db.prepare('INSERT OR IGNORE INTO wapi_descadastros (telefone, sequencia) VALUES (?, ?)')
      .bind(msg.telefone, sequenciaDoEnvio(ultima?.enviado_por)).run()
  }
  return Response.json({ ok: true })
}

export const GET = nada
