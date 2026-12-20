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

test('celular desconectado da W-API: não envia e devolve 503', async () => {
  const urls = []
  const rede = (conectado) => async (url) => {
    urls.push(url)
    return url.includes('fetch-instance') ? Response.json({ connected: conectado }) : Response.json({ messageId: 'M2' })
  }
  await assert.rejects(enviarTextoWapi(LIGADO, { telefone: '27999998888', texto: 'oi' }, rede(false)), { status: 503 })
  assert.equal(urls.some((u) => u.includes('send-text')), false)
  assert.equal(await enviarTextoWapi(LIGADO, { telefone: '27999998888', texto: 'oi' }, rede(true)), 'M2')
  // Consulta da conexão falhou: não bloqueia o envio.
  const id = await enviarTextoWapi(LIGADO, { telefone: '27999998888', texto: 'oi' }, async (url) => {
    if (url.includes('fetch-instance')) throw new Error('rede')
    return Response.json({ messageId: 'M3' })
  })
  assert.equal(id, 'M3')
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

test('lê o formato real da W-API (webhookReceived), põe o 9 e ignora o que o site mesmo enviou', () => {
  const real = { event: 'webhookReceived', instanceId: 'T1-ABC', isGroup: false, isNewsletter: false, messageId: 'R1', fromMe: false,
    chat: { id: '183455595199545@lid' }, sender: { id: '559992249708', senderLid: '183455595199545@lid', pushName: 'Ana' },
    fromApi: false, msgContent: { conversation: 'TESTE DE WEBHOOK' } }
  assert.deepEqual(mensagemDoWebhook(real, 'T1-ABC'), { wapi_msg_id: 'R1', telefone: '99992249708', nome_perfil: 'Ana', direcao: 'entrada', tipo: 'text', texto: 'TESTE DE WEBHOOK', lid: '183455595199545@lid' })
  assert.equal(mensagemDoWebhook({ ...real, fromApi: true }, 'T1-ABC'), null)
  assert.equal(mensagemDoWebhook({ ...real, isGroup: true }, 'T1-ABC'), null)
  const doCelular = mensagemDoWebhook({ ...real, event: 'webhookDelivery', fromMe: true, chat: { id: '5527999998888' } }, 'T1-ABC')
  assert.equal(doCelular.direcao, 'saida')
  assert.equal(doCelular.telefone, '27999998888')
  assert.equal(doCelular.nome_perfil, null)
  // Enviada pelo celular só com @lid: sai sem telefone e com o lid, para o webhook resolver em wapi_lids.
  const soLid = mensagemDoWebhook({ ...real, fromMe: true, chat: { id: '183455595199545@lid' } }, 'T1-ABC')
  assert.equal(soLid.direcao, 'saida')
  assert.equal(soLid.telefone, '')
  assert.equal(soLid.lid, '183455595199545@lid')
  const audio = mensagemDoWebhook({ ...real, msgContent: { audioMessage: { seconds: 3 } } }, 'T1-ABC')
  assert.equal(audio.tipo, 'audio')
  assert.equal(audio.texto, '[audio]')
})
