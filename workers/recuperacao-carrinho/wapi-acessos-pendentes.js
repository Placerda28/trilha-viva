import { chamarMeta, configuracaoMeta } from '../../lib/whatsapp-meta.js'
import { pedidoAcesso, textoAcesso, textoAcessoWapi } from '../../lib/whatsapp-acesso.js'
import { enviarTextoWapi, configuracaoWapi } from '../../lib/whatsapp-wapi.js'
import { SQL_DESCADASTRADO } from '../../lib/wapi-mensagens.js'
import { dentroDoHorario } from '../../lib/whatsapp-sequencia.js'
import { cabe, adiar } from './orcamento.js'

export async function enviarAcessosPendentes(env, opcoes = {}) {
  const db = env.DB
  const conexao = opcoes.conexaoWapi
  const agora = new Date(opcoes.agora || new Date())
  if (!db || !dentroDoHorario(agora) || !cabe(db, 2)) return 0
  const usaWapi = configuracaoWapi(env).pronto && conexao?.conectado === true
  const desde = conexao?.desconectado_desde
  const usaMeta = !usaWapi && desde && agora.getTime() - new Date(desde.replace(' ', 'T') + 'Z').getTime() >= 86400000
    && String(env.WA_ACESSO || '').toLowerCase() === 'ativo' && configuracaoMeta(env).ok
  if (!usaWapi && !usaMeta) return 0
  if (usaMeta) {
    const modelo = await db.prepare("SELECT status FROM whatsapp_modelos WHERE nome = 'acesso_liberado'").first()
    if (modelo?.status !== 'APPROVED') return 0
  }
  const pausa = await db.prepare('SELECT estado FROM whatsapp_estado WHERE id = 1').first()
  if (pausa?.estado !== 'ativo') return 0
  const limite = Math.min(20, Math.max(0, Number(env.WAPI_LIMITE_RODADA) || 0))
  const vagas = usaWapi ? Math.max(0, limite - (opcoes.wapiEnviados || 0)) : 20
  if (!vagas || !cabe(db, 1)) return 0
  const fila = await db.prepare(`SELECT id, telefone, nome, token, expira_em FROM wapi_acessos_pendentes
    WHERE estado = 'pendente' ORDER BY criado_em, id LIMIT ?`).bind(vagas).all()
  let enviados = 0
  for (const item of fila.results || []) {
    if (!cabe(db, 5)) { adiar(db, 'acessos_pendentes', 1); break }
    if (item.expira_em <= agora.toISOString().slice(0, 19).replace('T', ' ')) {
      await db.prepare("UPDATE wapi_acessos_pendentes SET estado = 'vencido', token = '' WHERE id = ? AND estado = 'pendente'").bind(item.id).run()
      continue
    }
    if (await db.prepare(SQL_DESCADASTRADO).bind(item.telefone, 'compra').first()) {
      await db.prepare("UPDATE wapi_acessos_pendentes SET estado = 'descadastrado', token = '' WHERE id = ? AND estado = 'pendente'").bind(item.id).run()
      continue
    }
    const reserva = await db.prepare("UPDATE wapi_acessos_pendentes SET estado = 'enviando' WHERE id = ? AND estado = 'pendente'").bind(item.id).run()
    if (!reserva.meta?.changes) continue
    try {
      const fetchImpl = opcoes.fetchImpl || globalThis.fetch
      const canal = usaWapi ? 'wapi' : 'meta'
      const textoWapi = usaWapi ? textoAcessoWapi(item.nome, item.token) : null
      const id = usaWapi
        ? await enviarTextoWapi(env, { telefone: item.telefone, texto: textoWapi }, fetchImpl, conexao)
        : await chamarMeta(env, pedidoAcesso(item, env), fetchImpl)
      await db.prepare("UPDATE wapi_acessos_pendentes SET estado = 'enviado', token = '', enviado_em = datetime('now'), canal = ? WHERE id = ?")
        .bind(canal, item.id).run()
      if (usaWapi) {
        opcoes.wapiEnviados = (opcoes.wapiEnviados || 0) + 1
        await db.prepare(`INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, direcao, tipo, texto, enviado_por)
          VALUES (?, ?, 'saida', 'text', ?, 'robo:acesso_liberado')`).bind(id || null, item.telefone, textoWapi).run()
      } else {
        await db.prepare(`INSERT OR IGNORE INTO whatsapp_mensagens (wa_msg_id, telefone, direcao, texto, enviado_por)
          VALUES (?, ?, 'saida', ?, 'acesso_liberado')`).bind(id, item.telefone, textoAcesso(item.nome)).run()
      }
      enviados++
    } catch (erro) {
      opcoes.logger?.error('Acesso pendente não enviado:', erro?.message || erro)
      // Sem resposta definitiva, a reserva fica para impedir um segundo envio.
      if (erro.status >= 400 || erro.codigo) await db.prepare("UPDATE wapi_acessos_pendentes SET estado = 'pendente' WHERE id = ? AND estado = 'enviando'").bind(item.id).run()
    }
  }
  return enviados
}
