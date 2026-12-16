import test from 'node:test'
import assert from 'node:assert/strict'
import { consultarSequenciasVendas, lerRodadaWapi } from '../../lib/gestao/whatsapp-vendas-robo.js'
import { gravarRodadaWapi } from '../../workers/recuperacao-carrinho/wapi-estado-rodada.js'
import { contarNaoLidasVendas } from '../../lib/gestao/whatsapp-vendas.js'

test('sequências de vendas contam envios, reservas e descadastros por frente', async () => {
  const sqls = []
  const respostas = [
    [{ frente: 'leads', total: 4, hoje: 1, sete_dias: 3 }, { frente: 'palco_teste', total: 2, hoje: 0, sete_dias: 2 }],
    [{ frente: 'palco_teste', estado: 'enviado', total: 2 }, { frente: 'palco_teste', estado: 'incerto', total: 1 }],
    [{ frente: 'leads', total: 3 }, { frente: 'acesso_liberado', total: 1 }],
    [{ frente: 'leads', telefone: '27999998888', em: '2026-12-12 12:00:00' }],
  ]
  const db = { prepare(sql) { const i = sqls.push(sql) - 1; return { all: async () => ({ results: respostas[i] }) } } }
  const linhas = await consultarSequenciasVendas(db)
  assert.equal(linhas.length, 4)
  assert.deepEqual([linhas[0].hoje, linhas[0].sete_dias, linhas[0].total, linhas[0].descadastros], [1, 3, 4, 3])
  assert.equal(linhas[0].ultimo.telefone, '27999998888')
  assert.deepEqual(linhas[2].reservas, { enviado: 2, incerto: 1, reservado: 0 })
  assert.equal(linhas[3].descadastros, 1)
  assert.match(sqls[0], /robo:lead_vs_4/)
  assert.match(sqls[0], /robo:acesso_liberado/)
  assert.match(sqls[0], /teste_ultimo_dia/)
  assert.match(sqls[0], /teste_terminou/)
  assert.match(sqls[0], /'-3 hours', 'start of day', '\+3 hours'/)
  assert.match(sqls[2], /COUNT\(DISTINCT d.telefone\)/)
})

test('última rodada traduz as chaves do Worker para estado legível', async () => {
  const db = { prepare() { return { first: async () => ({ leads: 1, pos_compra: 0, palco_teste: 1,
    limite_rodada: 20, rodada_em: '2026-12-12 12:00:00' }) } } }
  assert.deepEqual(await lerRodadaWapi(db), { leads: true, pos_compra: false, palco_teste: true,
    limite_rodada: 20, rodada_em: '2026-12-12T12:00:00Z', desconectado_desde: null, acessos_pendentes: 0 })
})

test('Worker registra as frentes e o limite da rodada no D1', async () => {
  let sql
  let valores
  const db = { prepare(query) { sql = query; return { bind(...args) { valores = args; return { run: async () => ({}) } } } } }
  await gravarRodadaWapi({ DB: db, WAPI_LEADS: '1', WAPI_POS_COMPRA: '0', WAPI_PALCO_TESTE: '1', WAPI_LIMITE_RODADA: '30' }, console)
  assert.match(sql, /ON CONFLICT\(id\) DO UPDATE/)
  assert.deepEqual(valores, [1, 0, 1, 20])
})

test('contador de vendas observa a última mensagem, mesmo que já tenha sido lida', async () => {
  let sql
  const db = { prepare(query) { sql = query; return { first: async () => ({ n: 2 }) } } }
  assert.equal(await contarNaoLidasVendas(db), 2)
  assert.match(sql, /m\.direcao = 'entrada'/)
  assert.doesNotMatch(sql, /lida_em/)
})
