import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enviarEventoMeta } from '../../lib/meta.js'
import { eventoMetaPalco, linkInstaladorPalco, URL_INSTALADOR } from '../../lib/palco-meta.js'
import { ROTAS_COMPRA_PALCO } from '../../lib/palco-checkout.mjs'

test('link do instalador preserva a origem e aceita somente um ID hex de 24 caracteres', () => {
  assert.equal(linkInstaladorPalco('aabbcc001122334455667788'), `${URL_INSTALADOR}&v=aabbcc001122334455667788`)
  assert.equal(linkInstaladorPalco('x&fbp=1'), URL_INSTALADOR)
  assert.equal(linkInstaladorPalco(null), URL_INSTALADOR)
})

test('a CAPI recebe o mesmo ID e os mesmos dados definidos para o Pixel do Palco', async (t) => {
  const tokenAnterior = process.env.META_CAPI_TOKEN
  process.env.META_CAPI_TOKEN = 'token-ficticio'
  t.after(() => {
    if (tokenAnterior === undefined) delete process.env.META_CAPI_TOKEN
    else process.env.META_CAPI_TOKEN = tokenAnterior
  })
  const casos = [
    ['visita', '/palco', 'ViewContent', { content_name: 'Palco', content_category: 'palco' }],
    ['download', '/palco', 'DownloadPalco', { content_name: 'palco_pagina', content_category: 'palco' }],
    ['download', '/palco/baixar', 'DownloadPalco', { content_name: 'palco_instalador', content_category: 'palco' }],
    ['link', '/palco/baixar', 'DownloadPalco', { content_name: 'palco_link_email', content_category: 'palco' }],
  ]
  for (const [acao, caminho, nome, dados] of casos) {
    const evento = eventoMetaPalco(acao, caminho)
    const id = crypto.randomUUID()
    let enviado
    const resultado = await enviarEventoMeta({
      nome: evento.nome,
      customData: evento.dados,
      id,
      fetchImpl: async (_url, opcoes) => {
        enviado = JSON.parse(opcoes.body).data[0]
        return Response.json({ events_received: 1 })
      },
    })
    assert.equal(resultado.enviado, true)
    assert.equal(enviado.event_name, nome)
    assert.equal(enviado.event_id, id)
    assert.deepEqual(enviado.custom_data, dados)
  }
  assert.equal(eventoMetaPalco('download', '/palco').personalizado, true)
  assert.equal(eventoMetaPalco('link', '/palco'), null)
  assert.equal(eventoMetaPalco('visita', '/palco/baixar'), null)
  for (const caminho of ROTAS_COMPRA_PALCO) {
    assert.equal(eventoMetaPalco('download', caminho), null)
  }
})

test('visita vai ao Worker do Palco só com segredo e código válido', async (t) => {
  const { encaminharVisitaPalco } = await import('../../lib/palco-visita.js')
  const anterior = process.env.PALCO_VISITA_TOKEN
  t.after(() => {
    if (anterior === undefined) delete process.env.PALCO_VISITA_TOKEN
    else process.env.PALCO_VISITA_TOKEN = anterior
  })
  let pedido
  const fetchImpl = async (url, opcoes) => {
    pedido = { url, opcoes }
    return new Response(null, { status: 204 })
  }
  const dados = { visita: 'aabbcc001122334455667788', fbp: 'fb.1.1.2', ip: '1.2.3.4', ua: 'x', origem: { source: 'ig' } }

  delete process.env.PALCO_VISITA_TOKEN
  assert.equal(await encaminharVisitaPalco(dados, fetchImpl), false)
  assert.equal(pedido, undefined)

  // Segredo gravado com quebra de linha no PowerShell (memória de 07/12) não pode estragar o cabeçalho.
  process.env.PALCO_VISITA_TOKEN = 'segredo-ficticio\r\n'
  assert.equal(await encaminharVisitaPalco({ ...dados, visita: 'x&fbp=1' }, fetchImpl), false)
  assert.equal(pedido, undefined)

  assert.equal(await encaminharVisitaPalco(dados, fetchImpl), true)
  assert.match(pedido.url, /\/api\/visita$/)
  assert.equal(pedido.opcoes.headers.Authorization, 'Bearer segredo-ficticio')
  const corpo = JSON.parse(pedido.opcoes.body)
  assert.equal(corpo.id, dados.visita)
  assert.equal(corpo.fbp, 'fb.1.1.2')
  assert.equal(corpo.utm_source, 'ig')

  assert.equal(await encaminharVisitaPalco(dados, async () => { throw new Error('rede') }), false)
})
