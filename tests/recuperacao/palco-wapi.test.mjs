import assert from 'node:assert/strict'
import test from 'node:test'
import { deveEnviarPalco, telefoneValido, executarPalcoWapi, enviarPalco } from '../../workers/recuperacao-carrinho/palco-wapi.js'
import { SQL_DESCADASTRADO, sequenciaDoEnvio, textoLead, textoPalco, pediuParaSair } from '../../lib/wapi-mensagens.js'

const agora = 1_800_000_000
const base = { telefone: '27996253839', assinou: false, iniciou_teste: false }

test('compra: três dias, sem teste e sem assinatura', () => {
  assert.equal(deveEnviarPalco({ ...base, em: agora - 3 * 86400 }, 'pos_compra', agora), true)
  assert.equal(deveEnviarPalco({ ...base, em: agora - 3 * 86400 + 1 }, 'pos_compra', agora), false)
  assert.equal(deveEnviarPalco({ ...base, em: agora - 4 * 86400, iniciou_teste: true }, 'pos_compra', agora), false)
  assert.equal(deveEnviarPalco({ ...base, em: agora - 4 * 86400, assinou: true }, 'pos_compra', agora), false)
})

test('teste: último dia e três dias após o fim; inválidos não entram', () => {
  assert.equal(deveEnviarPalco({ ...base, fim: agora + 3600 }, 'teste_ultimo_dia', agora), true)
  assert.equal(deveEnviarPalco({ ...base, fim: agora + 86401 }, 'teste_ultimo_dia', agora), false)
  assert.equal(deveEnviarPalco({ ...base, fim: agora }, 'teste_ultimo_dia', agora), false)
  assert.equal(deveEnviarPalco({ ...base, fim: agora - 3 * 86400 }, 'teste_terminou', agora), true)
  assert.equal(deveEnviarPalco({ ...base, fim: agora - 3 * 86400 + 1 }, 'teste_terminou', agora), false)
  assert.equal(deveEnviarPalco({ ...base, fim: agora - 7 * 86400 }, 'teste_terminou', agora), false)
  assert.equal(deveEnviarPalco({ ...base, em: agora - 10 * 86400 }, 'pos_compra', agora), false)
  assert.equal(deveEnviarPalco({ ...base, fim: agora - 4 * 86400, assinou: true }, 'teste_terminou', agora), false)
  assert.equal(deveEnviarPalco({ ...base, fim: agora - 4 * 86400, telefone: '' }, 'teste_terminou', agora), false)
  assert.equal(telefoneValido('5527996253839'), true)
  assert.equal(telefoneValido('2712345678'), false)
})

test('texto centralizado tem link, etapa e descadastro', () => {
  for (const etapa of [1, 2, 3, 4]) {
    const texto = textoLead(etapa, 'Paulo Silva', `https://trilhaviva.org/assinar?utm_campaign=lead_vs_${etapa}`)
    assert.match(texto, /Paulo/)
    assert.match(texto, /utm_campaign=lead_vs_/)
    assert.match(texto, /responda SAIR/)
  }
  for (const etapa of ['pos_compra', 'teste_ultimo_dia', 'teste_terminou']) assert.match(textoPalco(etapa, 'Paulo'), /responda SAIR/)
})

test('SAIR, PARAR e PARE são descadastros; conversa normal não é', () => {
  for (const texto of ['SAIR', ' parar ', 'Pare']) assert.equal(pediuParaSair(texto), true)
  for (const texto of ['quero sair?', 'não', '']) assert.equal(pediuParaSair(texto), false)
})

test('SAIR vale só para a sequência da última mensagem do robô', () => {
  assert.equal(sequenciaDoEnvio('robo:acesso_liberado'), 'compra')
  assert.equal(sequenciaDoEnvio('robo:pos_compra'), 'palco_pos_compra')
  assert.equal(sequenciaDoEnvio('teste_ultimo_dia'), 'palco_teste')
  assert.equal(sequenciaDoEnvio('robo:teste_terminou'), 'palco_teste')
  assert.equal(sequenciaDoEnvio('robo:lead_vs_3'), 'leads')
  assert.equal(sequenciaDoEnvio(null), 'todas')
  assert.match(SQL_DESCADASTRADO, /sequencia IN \(\?, 'todas'\)/)
})

test('desligado e fora do horário não consultam bancos nem enviam', async () => {
  assert.deepEqual(await executarPalcoWapi({}), { enviados: 0 })
  const env = { WAPI_ATIVO: '1', WAPI_INSTANCIA: 'x', WAPI_TOKEN: 'x', WAPI_WEBHOOK_CHAVE: 'x'.repeat(24), WAPI_POS_COMPRA: '1', DB: {}, PALCO_DB: {} }
  assert.deepEqual(await executarPalcoWapi(env, { agora: '2026-12-12T08:00:00Z' }), { enviados: 0 })
})

test('reserva única impede segundo envio da mesma etapa', async () => {
  const reservas = new Set()
  let chamadas = 0
  const db = { prepare(sql) {
    return { bind(...args) {
      return {
        async run() {
          if (sql.includes('INSERT OR IGNORE INTO wapi_robo_envios')) {
            const chave = args.slice(0, 3).join(':')
            if (reservas.has(chave)) return { meta: { changes: 0 } }
            reservas.add(chave)
          }
          return { meta: { changes: 1 } }
        },
      }
    } }
  } }
  const env = { DB: db, WAPI_ATIVO: '1', WAPI_INSTANCIA: 'x', WAPI_TOKEN: 'x', WAPI_WEBHOOK_CHAVE: 'x'.repeat(24) }
  // Conta só o envio; antes dele vem a consulta da conexão (fetch-instance).
  const fetchImpl = async (url) => { if (url.includes('send-text')) chamadas += 1; return { ok: true, json: async () => ({ messageId: 'm1' }) } }
  const item = { id: 'c1', telefone: base.telefone, nome: 'Paulo' }
  assert.equal(await enviarPalco(env, item, 'pos_compra', new Date(), fetchImpl, console), true)
  assert.equal(await enviarPalco(env, item, 'pos_compra', new Date(), fetchImpl, console), false)
  assert.equal(chamadas, 1)
})

test('aviso de prazo: só teste de conta, nunca o teste sem login', async () => {
  const { candidatosTeste } = await import('../../workers/recuperacao-carrinho/palco-wapi.js')
  let sql = ''
  const db = { prepare: (q) => { sql = q; return { bind: () => ({ all: async () => ({ results: [] }) }) } } }
  await candidatosTeste(db, 1_800_000_000)
  assert.ok(sql.includes("t.tipo IN ('conta3', 'conta7')"))
  assert.ok(!sql.includes('palco-teste-sem-conta'))
})
