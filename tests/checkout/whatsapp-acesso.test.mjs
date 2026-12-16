import test from 'node:test'
import assert from 'node:assert/strict'
import { acessoPorWhatsappLigado, enviarAcessoLiberado, pedidoAcesso, textoAcesso, textoAcessoWapi } from '../../lib/whatsapp-acesso.js'

const ligado = { WA_ACESSO: 'ativo', WA_PHONE_NUMBER_ID: '123', WA_TOKEN: 'tok' }

function bancoFalso(estado = 'ativo') {
  const gravadas = []
  return {
    gravadas,
    prepare(sql) {
      let valores = []
      return {
        bind(...v) {
          valores = v
          return this
        },
        async first() {
          if (sql.includes('FROM tokens')) return { expira_em: '2026-12-23 13:00:00' }
          return sql.includes('whatsapp_estado') ? { estado } : null
        },
        async run() {
          gravadas.push(valores)
          return { meta: { changes: 1 } }
        },
      }
    },
  }
}

function metaFalsa(chamadas, ok = true) {
  return async (url, init) => {
    chamadas.push({ url, corpo: JSON.parse(init.body) })
    return {
      ok,
      status: ok ? 200 : 400,
      json: async () => (ok ? { messages: [{ id: 'wamid.1' }] } : { error: { code: 132001, message: 'modelo' } }),
    }
  }
}

test('desligado enquanto WA_ACESSO não for "ativo": não chama a Meta', async () => {
  const chamadas = []
  const r = await enviarAcessoLiberado({ ...ligado, WA_ACESSO: '' }, bancoFalso(), { telefone: '27999990000', nome: 'Ana', token: 't' }, metaFalsa(chamadas))
  assert.equal(r, 'desligado')
  assert.equal(chamadas.length, 0)
})

test('respeita a pausa geral do WhatsApp', async () => {
  const chamadas = []
  const r = await enviarAcessoLiberado(ligado, bancoFalso('pausado'), { telefone: '27999990000', nome: 'Ana', token: 't' }, metaFalsa(chamadas))
  assert.equal(r, 'pausado')
  assert.equal(chamadas.length, 0)
})

test('ligado: manda o modelo acesso_liberado com o código do link no botão', async () => {
  const chamadas = []
  const db = bancoFalso()
  const r = await enviarAcessoLiberado(ligado, db, { telefone: '5527999990000', nome: 'Ana Souza', token: 'abc' }, metaFalsa(chamadas))
  assert.equal(r, 'enviado')
  const corpo = chamadas[0].corpo
  assert.equal(corpo.to, '5527999990000')
  assert.equal(corpo.template.name, 'acesso_liberado')
  assert.equal(corpo.template.components[0].parameters[0].text, 'Ana')
  assert.equal(corpo.template.components[1].parameters[0].text, 'abc')
  assert.equal(db.gravadas[0][2], textoAcesso('Ana Souza'))
})

test('falha da Meta nunca estoura (o aviso do Mercado Pago segue)', async () => {
  const r = await enviarAcessoLiberado(ligado, bancoFalso(), { telefone: '27999990000', nome: 'Ana', token: 't' }, metaFalsa([], false))
  assert.equal(r, 'falhou')
})

const wapi = { WAPI_ATIVO: '1', WAPI_INSTANCIA: 'T1', WAPI_TOKEN: 'tk', WAPI_WEBHOOK_CHAVE: 'k'.repeat(32) }

test('W-API pronta: manda texto com o link e o Palco pelo número de vendas, sem chamar a Meta', async () => {
  const chamadas = []
  const db = bancoFalso()
  const r = await enviarAcessoLiberado({ ...ligado, ...wapi }, db, { telefone: '27999990000', nome: 'Ana Souza', token: 'a b' }, async (url, init) => {
    chamadas.push({ url, corpo: JSON.parse(init.body) })
    return Response.json({ messageId: 'W1' })
  })
  assert.equal(r, 'enviado')
  assert.equal(chamadas.length, 1)
  assert.match(chamadas[0].url, /api\.w-api\.app\/v1\/message\/send-text/)
  assert.equal(chamadas[0].corpo.phone, '5527999990000')
  assert.equal(chamadas[0].corpo.message, textoAcessoWapi('Ana Souza', 'a b'))
  assert.match(chamadas[0].corpo.message, /criar-senha\?t=a%20b/)
  assert.match(chamadas[0].corpo.message, /trilhaviva\.org\/palco/)
  assert.ok(chamadas[0].corpo.message.length <= 1000)
  assert.deepEqual(db.gravadas[0].slice(0, 2), ['W1', '27999990000'])
})

test('W-API falhou: cai no modelo da Meta; sem Meta ligada, falhou', async () => {
  const chamadas = []
  const misto = async (url, init) => {
    if (String(url).includes('w-api')) return Response.json({ error: true, message: 'fora' }, { status: 500 })
    return metaFalsa(chamadas)(url, init)
  }
  assert.equal(await enviarAcessoLiberado({ ...ligado, ...wapi }, bancoFalso(), { telefone: '27999990000', nome: 'Ana', token: 't' }, misto), 'enviado')
  assert.equal(chamadas[0].corpo.template.name, 'acesso_liberado')
  assert.equal(await enviarAcessoLiberado(wapi, bancoFalso(), { telefone: '27999990000', nome: 'Ana', token: 't' }, misto), 'falhou')
  assert.equal(acessoPorWhatsappLigado(wapi), true)
})

test('sem telefone válido não envia', async () => {
  assert.equal(await enviarAcessoLiberado(ligado, bancoFalso(), { telefone: '123', nome: 'Ana', token: 't' }), 'sem_telefone')
  assert.equal(pedidoAcesso({ telefone: '27999990000', nome: '', token: 'x' }).template.components[0].parameters[0].text, 'tudo bem')
})

test('W-API desconectada guarda acesso pendente e não chama a Meta', async () => {
  const db = bancoFalso()
  const chamadas = []
  const resultado = await enviarAcessoLiberado({ ...ligado, ...wapi }, db,
    { telefone: '27999990000', nome: 'Ana', token: 'token-ficticio' }, async (url) => {
      chamadas.push(url)
      return Response.json({ connected: false })
    })
  assert.equal(resultado, 'pendente')
  assert.equal(chamadas.length, 1)
  assert.match(chamadas[0], /fetch-instance/)
  assert.deepEqual(db.gravadas[0].slice(0, 3), ['27999990000', 'Ana', 'token-ficticio'])
})
