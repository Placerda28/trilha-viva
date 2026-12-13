import { cabe } from './orcamento.js'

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
