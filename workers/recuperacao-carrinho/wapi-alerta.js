import { chamarMeta, configuracaoMeta, telefoneComPais } from '../../lib/whatsapp-meta.js'
import { emailAoSuporte } from './whatsapp-estado.js'
import { cabe } from './orcamento.js'

export const TEXTO_MODELO_ALERTA = 'Atenção: o WhatsApp de vendas (W-API) {{1}}. Confira no painel da W-API e leia o QR Code se precisar.'
const NOME = 'alerta_wapi'
const EVENTOS = {
  desconexao: { email: 'aviso_desconexao_em', whatsapp: 'aviso_desconexao_whatsapp_em', texto: 'desconectou. Os envios estão em espera por até 24 horas' },
  meta: { email: 'aviso_meta_em', whatsapp: 'aviso_meta_whatsapp_em', texto: 'segue desconectado há 24 horas. Os leads passam para a Meta' },
  reconexao: { email: 'aviso_reconexao_em', whatsapp: 'aviso_reconexao_whatsapp_em', texto: 'reconectou. Os envios pela W-API foram retomados' },
}

async function modeloAlerta(env, db, fetchImpl, logger) {
  if (!env.WA_WABA_ID || !configuracaoMeta(env).ok || !cabe(db, 2)) return false
  const anterior = await db.prepare(`SELECT status, conferido_em FROM whatsapp_modelos WHERE nome = ?`).bind(NOME).first()
  if (anterior?.status === 'APPROVED') return true
  if (anterior?.conferido_em && Date.now() - new Date(anterior.conferido_em.replace(' ', 'T') + 'Z').getTime() < 1800000) return false
  const { versao, token } = configuracaoMeta(env)
  const base = `https://graph.facebook.com/${versao}/${env.WA_WABA_ID}/message_templates`
  try {
    const resposta = await fetchImpl(`${base}?name=${NOME}&fields=name,status,language`, { headers: { Authorization: `Bearer ${token}` } })
    if (!resposta.ok) throw new Error(`Meta HTTP ${resposta.status}`)
    const dados = await resposta.json()
    const modelo = (dados.data || []).find((m) => m.name === NOME && m.language === 'pt_BR')
    let status = modelo?.status || 'NAO_ENCONTRADO'
    if (status === 'NAO_ENCONTRADO' && !anterior) {
      const criacao = await fetchImpl(base, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: NOME, language: 'pt_BR', category: 'UTILITY', components: [{ type: 'BODY', text: TEXTO_MODELO_ALERTA, example: { body_text: [['desconectou']] } }] }) })
      if (!criacao.ok) throw new Error(`Meta HTTP ${criacao.status}`)
      status = 'PENDING'
    }
    await db.prepare(`INSERT INTO whatsapp_modelos (nome, status, conferido_em) VALUES (?, ?, datetime('now'))
      ON CONFLICT(nome) DO UPDATE SET status = excluded.status, conferido_em = excluded.conferido_em`).bind(NOME, status).run()
    return status === 'APPROVED'
  } catch (erro) {
    logger.error('Falha ao acompanhar alerta_wapi:', erro?.message || erro)
    return false
  }
}

export async function avisarConexaoWapi(env, conexao, opcoes = {}) {
  const db = env.DB
  if (!db || !conexao || !cabe(db, 3)) return
  const agora = new Date(opcoes.agora || new Date())
  const desde = conexao.desconectado_desde
  const horas = desde ? (agora.getTime() - new Date(desde.replace(' ', 'T') + 'Z').getTime()) / 3600000 : 0
  const evento = conexao.reconectou ? 'reconexao' : desde && horas >= 24 ? 'meta' : desde ? 'desconexao' : null
  const fetchImpl = opcoes.fetchImpl || globalThis.fetch
  if (evento && !conexao[EVENTOS[evento].email]) {
    const { email: coluna, texto } = EVENTOS[evento]
    const marcado = await db.prepare(`UPDATE wapi_estado_rodada SET ${coluna} = datetime('now') WHERE id = 1 AND ${coluna} IS NULL`).run()
    if (marcado.meta?.changes) {
      try {
        await emailAoSuporte(env, { assunto: 'WhatsApp de vendas: ' + evento, texto, html: '<p>' + texto + '</p>', chave: `wapi-${evento}-${desde || agora.toISOString()}` }, fetchImpl)
      } catch (erro) {
        opcoes.logger?.error('Falha no e-mail do alerta W-API:', erro?.message || erro)
        await db.prepare(`UPDATE wapi_estado_rodada SET ${coluna} = NULL WHERE id = 1 AND ${coluna} IS NOT NULL`).run()
      }
    }
  }
  if (!/^55[0-9]{10,11}$/.test(String(env.WAPI_ALERTA_PARA || '')) || !cabe(db, 2)) return
  const fila = await db.prepare(`SELECT aviso_desconexao_em, aviso_meta_em, aviso_reconexao_em,
    aviso_desconexao_whatsapp_em, aviso_meta_whatsapp_em, aviso_reconexao_whatsapp_em
    FROM wapi_estado_rodada WHERE id = 1`).first()
  const pendentes = Object.entries(EVENTOS).filter(([, colunas]) => fila?.[colunas.email] && !fila?.[colunas.whatsapp])
  if (!pendentes.length || !(await modeloAlerta(env, db, fetchImpl, opcoes.logger || console))) return
  for (const [nome, colunas] of pendentes) {
    if (!cabe(db, 1)) break
    const marcado = await db.prepare(`UPDATE wapi_estado_rodada SET ${colunas.whatsapp} = datetime('now')
      WHERE id = 1 AND ${colunas.email} IS NOT NULL AND ${colunas.whatsapp} IS NULL`).run()
    if (!marcado.meta?.changes) continue
    try {
      await chamarMeta(env, { messaging_product: 'whatsapp', to: telefoneComPais(env.WAPI_ALERTA_PARA), type: 'template',
        template: { name: NOME, language: { code: 'pt_BR' }, components: [{ type: 'body', parameters: [{ type: 'text', text: colunas.texto }] }] } }, fetchImpl)
    } catch (erro) {
      opcoes.logger?.error(`Falha no WhatsApp do alerta ${nome}:`, erro?.message || erro)
      if (erro.codigo || erro.status >= 400) await db.prepare(`UPDATE wapi_estado_rodada SET ${colunas.whatsapp} = NULL WHERE id = 1`).run()
    }
  }
}
