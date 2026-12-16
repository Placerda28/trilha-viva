import { cabe } from './orcamento.js'
import { estadoWapi, configuracaoWapi } from '../../lib/whatsapp-wapi.js'

export async function consultarConexaoRodada(env, opcoes = {}) {
  if (!env.DB || !configuracaoWapi(env).pronto || !cabe(env.DB, 2)) return null
  const agora = opcoes.agora ? new Date(opcoes.agora) : new Date()
  const conexao = await estadoWapi(env, opcoes.fetchImpl || globalThis.fetch)
  const anterior = await env.DB.prepare(`SELECT desconectado_desde, primeira_falha_em, falhas_consecutivas,
    aviso_desconexao_em, aviso_meta_em, aviso_reconexao_em FROM wapi_estado_rodada WHERE id = 1`).first()
  if (!anterior || !conexao || conexao.conectado === null) return anterior
    ? { ...anterior, conectado: anterior.desconectado_desde ? false : null }
    : { conectado: null }
  const agoraSql = agora.toISOString().slice(0, 19).replace('T', ' ')
  if (conexao.conectado) {
    await env.DB.prepare(`UPDATE wapi_estado_rodada SET desconectado_desde = NULL,
      primeira_falha_em = NULL, falhas_consecutivas = 0 WHERE id = 1`).run()
    return { ...anterior, conectado: true, desconectado_desde: null, reconectou: Boolean(anterior.desconectado_desde) }
  }
  const falhas = Math.min(2, Number(anterior.falhas_consecutivas || 0) + 1)
  const primeira = anterior.primeira_falha_em || agoraSql
  const desde = falhas === 2 ? (anterior.desconectado_desde || primeira) : null
  await env.DB.prepare(`UPDATE wapi_estado_rodada SET primeira_falha_em = ?,
    falhas_consecutivas = ?, desconectado_desde = ?,
    aviso_desconexao_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_desconexao_em END,
    aviso_meta_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_meta_em END,
    aviso_reconexao_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_reconexao_em END,
    aviso_desconexao_whatsapp_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_desconexao_whatsapp_em END,
    aviso_meta_whatsapp_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_meta_whatsapp_em END,
    aviso_reconexao_whatsapp_em = CASE WHEN falhas_consecutivas = 0 THEN NULL ELSE aviso_reconexao_whatsapp_em END
    WHERE id = 1`)
    .bind(primeira, falhas, desde).run()
  return { ...anterior, conectado: false, falhas_consecutivas: falhas, desconectado_desde: desde }
}

// Uma consulta no fim da rodada; a margem do orçamento já a reserva.
export async function gravarRodadaWapi(env, logger) {
  if (!env.DB || !cabe(env.DB, 1)) return
  try {
    await env.DB.prepare(`INSERT INTO wapi_estado_rodada
      (id, leads, pos_compra, palco_teste, limite_rodada, rodada_em)
      VALUES (1, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET leads = excluded.leads, pos_compra = excluded.pos_compra,
        palco_teste = excluded.palco_teste, limite_rodada = excluded.limite_rodada,
        rodada_em = excluded.rodada_em`)
      .bind(Number(env.WAPI_LEADS === '1'), Number(env.WAPI_POS_COMPRA === '1'),
        Number(env.WAPI_PALCO_TESTE === '1'), Math.min(20, Math.max(0, Number(env.WAPI_LIMITE_RODADA) || 0))).run()
  } catch (erro) {
    // A migração chega antes do deploy; em ambiente local antigo, não bloqueia o cron.
    if (String(erro?.message || '').includes('no such table: wapi_estado_rodada')) return
    logger.error('Falha ao gravar estado da rodada W-API:', erro)
  }
}
