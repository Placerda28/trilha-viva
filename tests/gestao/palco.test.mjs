import test from 'node:test'
import assert from 'node:assert/strict'
import { caminhoVistaPalco, responderRelato } from '../../lib/gestao/palco.js'

const id = 'relato-1'
const caminho = '/v1/admin/relatos/' + id
const relato = { email: 'cliente@example.com', resumo: 'Falha ao abrir', status: 'novo' }

test('valida o texto e o identificador antes de chamar o Worker', async () => {
  for (const texto of [null, 42, '', '  ', 'a'.repeat(8001)]) {
    await assert.rejects(responderRelato({ id, texto, chamar: assert.fail }), { status: 400 })
  }
  await assert.rejects(responderRelato({ id: '../outro', texto: 'Resposta', chamar: assert.fail }), { status: 400 })
})

test('envia o e-mail antes do POST de registro e aceita o limite de 8000 caracteres', async () => {
  const passos = []
  const resposta = 'a'.repeat(8000)
  const resultado = await responderRelato({
    id, texto: resposta,
    chamar: async (url, corpo) => {
      passos.push(url)
      if (url === caminho) return relato
      assert.deepEqual(corpo, { resposta })
      return { id, status: 'respondido', resposta }
    },
    enviarEmail: async ({ para, resumo, resposta: texto, chave }) => {
      passos.push('email')
      assert.equal(para, relato.email)
      assert.equal(resumo, relato.resumo)
      assert.equal(texto, resposta)
      assert.match(chave, /^[0-9a-f]{64}$/)
      return true
    },
  })
  assert.equal(resultado.status, 'respondido')
  assert.deepEqual(passos, [caminho, 'email', caminho + '/resposta'])
})

test('sem e-mail ou com relato respondido, não envia nem registra', async () => {
  for (const [dados, status] of [[{ ...relato, email: null }, 422], [{ ...relato, status: 'respondido' }, 409]]) {
    await assert.rejects(responderRelato({
      id, texto: 'Resposta',
      chamar: async (url) => {
        assert.equal(url, caminho)
        return dados
      },
      enviarEmail: assert.fail,
    }), { status })
  }
})

test('falha de envio impede o registro', async () => {
  await assert.rejects(responderRelato({
    id, texto: 'Resposta',
    chamar: async (url) => {
      assert.equal(url, caminho)
      return relato
    },
    enviarEmail: async () => false,
  }), { status: 502, emailEnviado: false })
})

test('distingue falha após envio e reutiliza a chave ao repetir o mesmo texto', async () => {
  const chaves = []
  const opcoes = {
    id, texto: ' Resposta ',
    chamar: async (url) => {
      if (url === caminho) return relato
      throw new Error('conexão interrompida')
    },
    enviarEmail: async ({ chave, resposta }) => {
      assert.equal(resposta, 'Resposta')
      chaves.push(chave)
      return true
    },
  }
  for (let tentativa = 0; tentativa < 2; tentativa += 1) {
    await assert.rejects(responderRelato(opcoes), { status: 502, emailEnviado: true })
  }
  assert.equal(chaves.length, 2)
  assert.equal(chaves[0], chaves[1])
})

test('telas da Gestão do Palco só leem rotas conhecidas do Worker', () => {
  assert.equal(caminhoVistaPalco('metricas'), '/v1/admin/palco/metricas')
  assert.equal(caminhoVistaPalco('leads7'), '/v1/admin/palco/leads?tipo=7')
  assert.equal(caminhoVistaPalco('leads3'), '/v1/admin/palco/leads?tipo=3')
  for (const vista of [null, '', 'toString', '__proto__', '../relatos', 'leads']) {
    assert.throws(() => caminhoVistaPalco(vista), { status: 400 })
  }
})
