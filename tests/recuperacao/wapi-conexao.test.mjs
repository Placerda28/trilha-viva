import test from 'node:test'
import assert from 'node:assert/strict'
import { consultarConexaoRodada } from '../../workers/recuperacao-carrinho/wapi-estado-rodada.js'
import { enviarTextoWapi } from '../../lib/whatsapp-wapi.js'
import { executarLeadsWhatsapp } from '../../workers/recuperacao-carrinho/leads-whatsapp.js'
import { executarPalcoWapi } from '../../workers/recuperacao-carrinho/palco-wapi.js'
import { enviarAcessosPendentes } from '../../workers/recuperacao-carrinho/wapi-acessos-pendentes.js'
import { avisarConexaoWapi } from '../../workers/recuperacao-carrinho/wapi-alerta.js'

const config = { WAPI_ATIVO: '1', WAPI_INSTANCIA: 'teste', WAPI_TOKEN: 'teste', WAPI_WEBHOOK_CHAVE: 'x'.repeat(24) }

function banco() {
  const linha = { primeira_falha_em: null, desconectado_desde: null, falhas_consecutivas: 0 }
  const db = { prepare(sql) { return {
    first: async () => ({ ...linha }),
    bind(...valores) { return {
      run: async () => {
        if (sql.includes('primeira_falha_em = ?')) Object.assign(linha, { primeira_falha_em: valores[0], falhas_consecutivas: valores[1], desconectado_desde: valores[2] })
        return { meta: { changes: 1 } }
      },
    } },
    run: async () => { Object.assign(linha, { primeira_falha_em: null, desconectado_desde: null, falhas_consecutivas: 0 }) },
  } } }
  return { db, linha }
}

test('desconexão exige duas rodadas; consulta falha preserva o estado', async () => {
  const { db, linha } = banco()
  const env = { ...config, DB: db }
  const falsa = async () => ({ ok: true, json: async () => ({ connected: false }) })
  const falha = async () => { throw new Error('rede') }
  const primeira = await consultarConexaoRodada(env, { agora: '2026-12-16T10:00:00Z', fetchImpl: falsa })
  assert.equal(primeira.desconectado_desde, null)
  await consultarConexaoRodada(env, { agora: '2026-12-16T10:10:00Z', fetchImpl: falha })
  assert.equal(linha.falhas_consecutivas, 1)
  const segunda = await consultarConexaoRodada(env, { agora: '2026-12-16T10:20:00Z', fetchImpl: falsa })
  assert.equal(segunda.desconectado_desde, '2026-12-16 10:00:00')
})

test('envio com estado conhecido faz apenas a chamada de envio', async () => {
  let chamadas = 0
  await enviarTextoWapi(config, { telefone: '27999998888', texto: 'teste' }, async () => {
    chamadas++
    return { ok: true, json: async () => ({ messageId: 'x' }) }
  }, { conectado: true })
  assert.equal(chamadas, 1)
})

test('leads e Palco esperam durante a desconexão', async () => {
  const conexaoWapi = { conectado: false, desconectado_desde: '2026-12-16 10:00:00' }
  assert.deepEqual(await executarLeadsWhatsapp({ ...config, WAPI_LEADS: '1' }, { conexaoWapi }), { enviados: 0, ignorados: 0, falhas: 0 })
  assert.deepEqual(await executarPalcoWapi({ ...config }, { conexaoWapi }), { enviados: 0 })
})

test('acesso pendente espera, sai na reconexão e não duplica', async () => {
  let estado = 'pendente'
  let chamadas = 0
  const item = { id: 1, telefone: '27999998888', nome: 'Teste', token: 'ficticio', expira_em: '2026-12-23 13:00:00' }
  const db = { prepare(sql) { let valores = []
    return { bind(...args) { valores = args; return this },
      first: async () => sql.includes('whatsapp_estado') ? { estado: 'ativo' } : null,
      all: async () => ({ results: estado === 'pendente' ? [item] : [] }),
      run: async () => {
        if (sql.includes("estado = 'enviando'")) { estado = 'enviando'; return { meta: { changes: 1 } } }
        if (sql.includes("estado = 'enviado'")) estado = 'enviado'
        return { meta: { changes: 1 }, valores }
      },
    }
  } }
  const env = { ...config, DB: db, WAPI_LIMITE_RODADA: '5' }
  const opcoes = { agora: '2026-12-16T13:00:00Z', conexaoWapi: { conectado: false, desconectado_desde: '2026-12-16 12:00:00' },
    fetchImpl: async () => { chamadas++; return { ok: true, json: async () => ({ messageId: 'id-teste' }) } } }
  assert.equal(await enviarAcessosPendentes(env, opcoes), 0)
  assert.equal(estado, 'pendente')
  opcoes.conexaoWapi = { conectado: true }
  assert.equal(await enviarAcessosPendentes(env, opcoes), 1)
  assert.equal(await enviarAcessosPendentes(env, opcoes), 0)
  assert.equal(chamadas, 1)
  assert.equal(estado, 'enviado')
})

test('após 24 horas, acesso pendente usa o modelo aprovado da Meta', async () => {
  let corpo
  let estado = 'pendente'
  const db = { prepare(sql) { return { bind() { return this },
    first: async () => sql.includes('whatsapp_modelos') ? { status: 'APPROVED' }
      : sql.includes('whatsapp_estado') ? { estado: 'ativo' } : null,
    all: async () => ({ results: estado === 'pendente' ? [{ id: 1, telefone: '27999998888', nome: 'Teste', token: 'ficticio', expira_em: '2026-12-23 13:00:00' }] : [] }),
    run: async () => { if (sql.includes("estado = 'enviando'")) estado = 'enviando'; if (sql.includes("estado = 'enviado'")) estado = 'enviado'; return { meta: { changes: 1 } } },
  } } }
  const env = { DB: db, WA_ACESSO: 'ativo', WA_PHONE_NUMBER_ID: 'teste', WA_TOKEN: 'teste' }
  const opcoes = { agora: '2026-12-16T13:00:00Z', conexaoWapi: { conectado: false, desconectado_desde: '2026-12-15 12:00:00' },
    fetchImpl: async (_url, pedido) => { corpo = JSON.parse(pedido.body); return { ok: true, json: async () => ({ messages: [{ id: 'meta-id' }] }) } } }
  assert.equal(await enviarAcessosPendentes(env, opcoes), 1)
  assert.equal(corpo.template.name, 'acesso_liberado')
  assert.equal(estado, 'enviado')
})

test('avisos de desconexão, 24 horas e reconexão saem uma vez', async () => {
  const marcas = {}
  let emails = 0
  let whatsapps = 0
  const db = { prepare(sql) { return { bind() { return this },
    first: async () => sql.includes('FROM whatsapp_modelos') ? { status: 'APPROVED' } : { ...marcas },
    run: async () => {
      const coluna = sql.match(/SET (aviso_\w+_em) = datetime/)
      if (coluna) {
        if (marcas[coluna[1]]) return { meta: { changes: 0 } }
        marcas[coluna[1]] = '2026-12-16 13:00:00'
      }
      return { meta: { changes: 1 } }
    },
  } } }
  const env = { DB: db, WA_ENCAMINHAR_PARA: 'suporte@example.test', RESEND_API_KEY: 'teste', EMAIL_FROM: 'teste@example.test',
    WA_PHONE_NUMBER_ID: 'teste', WA_TOKEN: 'teste', WA_WABA_ID: 'teste', WAPI_ALERTA_PARA: '5511999999999' }
  const opcoes = { agora: '2026-12-16T13:00:00Z', fetchImpl: async (url) => {
    if (url.includes('resend.com')) { emails++; return { ok: true } }
    whatsapps++
    return { ok: true, json: async () => ({ messages: [{ id: 'teste' }] }) }
  } }
  const eventos = [
    { conectado: false, desconectado_desde: '2026-12-16 12:00:00' },
    { conectado: false, desconectado_desde: '2026-12-15 12:00:00' },
    { conectado: true, reconectou: true },
  ]
  for (const conexao of eventos) {
    await avisarConexaoWapi(env, conexao, opcoes)
    await avisarConexaoWapi(env, conexao, opcoes)
  }
  assert.equal(emails, 3)
  assert.equal(whatsapps, 3)
})
