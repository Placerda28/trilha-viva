import test from 'node:test'
import assert from 'node:assert/strict'
import { listarConversasVendas, marcarLidaVendas, totaisVendas } from '../../lib/gestao/whatsapp-vendas.js'
import { enviarTextoWapi } from '../../lib/whatsapp-wapi.js'

test('vendas reúne histórico limitado e prefere nome de compra ao perfil', async () => {
  const consultas = []
  const respostas = [
    [{ telefone: '27999998888', ultima_em: '2026-12-12 12:00:00', ultima_entrada_em: '2026-12-12 12:00:00', nao_lidas: 1 }],
    [{ id: 1, telefone: '27999998888', direcao: 'entrada', texto: 'Olá', nome_perfil: 'Perfil', criado_em: '2026-12-12 12:00:00' }],
    [],
    [{ telefone: '27999998888', nome: 'Cliente', email: 'cliente@exemplo.com' }],
    [],
  ]
  const db = { prepare(sql) {
    consultas.push(sql)
    const i = consultas.length - 1
    return { bind: () => ({ all: async () => ({ results: respostas[i] }) }), all: async () => ({ results: respostas[i] }) }
  } }
  const [c] = await listarConversasVendas(db)
  assert.equal(c.nome, 'Cliente')
  assert.equal(c.email, 'cliente@exemplo.com')
  assert.equal(c.mensagens[0].texto, 'Olá')
  assert.equal(c.nao_lidas, 1)
  assert.equal(c.janela_aberta, true)
  assert.match(consultas[0], /LIMIT 50/)
  assert.match(consultas[1], /ordem <= 30/)
  assert.match(consultas[3], /JOIN clientes/)
})

test('leitura marca só entradas pendentes; totais viram números', async () => {
  let sql
  let telefone
  const db = { prepare(query) {
    sql = query
    return { bind(valor) { telefone = valor; return { run: async () => ({ meta: { changes: 1 } }) } },
      first: async () => ({ conversas: '2', nao_lidas: '3', enviadas: '4' }) }
  } }
  assert.deepEqual(await totaisVendas(db), { conversas: 2, nao_lidas: 3, enviadas: 4 })
  await marcarLidaVendas(db, '27999998888')
  assert.equal(telefone, '27999998888')
  assert.match(sql, /direcao = 'entrada' AND \(lida_em IS NULL OR lida_em = ''\)/)
})

test('envio de vendas recusa texto longo antes de chamar a W-API', async () => {
  const env = { WAPI_ATIVO: '1', WAPI_INSTANCIA: 'i', WAPI_TOKEN: 't', WAPI_WEBHOOK_CHAVE: 'k'.repeat(24) }
  await assert.rejects(enviarTextoWapi(env, { telefone: '27999998888', texto: 'a'.repeat(1001) }, assert.fail), { status: 400 })
})
