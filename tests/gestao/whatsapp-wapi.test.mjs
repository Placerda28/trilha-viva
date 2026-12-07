import test from 'node:test'
import assert from 'node:assert/strict'
import { configuracaoWapi, enviarTextoWapi, mensagemDoWebhook } from '../../lib/whatsapp-wapi.js'

const LIGADO = { WAPI_ATIVO: '1', WAPI_INSTANCIA: 'T1-ABC', WAPI_TOKEN: 'tok', WAPI_WEBHOOK_CHAVE: 'k'.repeat(32) }

test('desligada por padrão e diz o que falta', () => {
  assert.deepEqual(configuracaoWapi({}).faltando, ['WAPI_INSTANCIA', 'WAPI_TOKEN', 'WAPI_WEBHOOK_CHAVE'])
  assert.equal(configuracaoWapi({ ...LIGADO, WAPI_ATIVO: '0' }).pronto, false)
  assert.equal(configuracaoWapi(LIGADO).pronto, true)
})

test('não envia desligada; ligada manda para a W-API com 55 e token', async () => {
  await assert.rejects(enviarTextoWapi({}, { telefone: '27999998888', texto: 'oi' }, assert.fail), { status: 503 })
  let pedido
  const id = await enviarTextoWapi(LIGADO, { telefone: '27999998888', texto: ' Olá ' }, async (url, init) => {
    pedido = { url, init }
    return Response.json({ messageId: 'M1' })
  })
  assert.equal(id, 'M1')
  assert.equal(pedido.url, 'https://api.w-api.app/v1/message/send-text?instanceId=T1-ABC')
  assert.equal(pedido.init.headers.Authorization, 'Bearer tok')
  assert.deepEqual(JSON.parse(pedido.init.body), { phone: '5527999998888', message: 'Olá' })
  await assert.rejects(enviarTextoWapi(LIGADO, { telefone: '123', texto: 'x' }, assert.fail), { status: 400 })
  await assert.rejects(enviarTextoWapi(LIGADO, { telefone: '27999998888', texto: 'x' }, async () => Response.json({ error: true, message: 'x' }, { status: 400 })))
})

test('lê o webhook de mensagem recebida e ignora grupo e outra instância', () => {
  const corpo = { event: 'message.received', instanceId: 'T1-ABC', data: { messageId: 'A1', phone: '5527999998888', pushName: 'Ana',
    message: { conversation: 'Quero o Palco' }, type: 'text', fromMe: false, isGroup: false } }
  assert.deepEqual(mensagemDoWebhook(corpo, 'T1-ABC'), { wapi_msg_id: 'A1', telefone: '27999998888', nome_perfil: 'Ana', direcao: 'entrada', tipo: 'text', texto: 'Quero o Palco' })
  assert.equal(mensagemDoWebhook(corpo, 'OUTRA'), null)
  assert.equal(mensagemDoWebhook({ ...corpo, data: { ...corpo.data, isGroup: true } }, 'T1-ABC'), null)
  const foto = mensagemDoWebhook({ ...corpo, data: { ...corpo.data, type: 'image', message: { imageMessage: { mimetype: 'image/jpeg' } } } }, 'T1-ABC')
  assert.equal(foto.texto, '[image]')
})
