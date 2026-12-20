import assert from 'node:assert/strict'
import test from 'node:test'
import { destinoMercadoPago, montarPedidoPalco, retirarTicket, retornoPalco } from '../../lib/palco-checkout.mjs'

test('checkout do Palco envia somente ticket e plano no JSON para os três produtos', () => {
  for (const plano of ['mensal', 'anual', 'acervo-vitalicio']) {
    const pedido = montarPedidoPalco('ticket&teste', plano)
    assert.equal(pedido.method, 'POST')
    assert.equal(pedido.headers['Content-Type'], 'application/json')
    assert.equal(pedido.referrerPolicy, 'no-referrer')
    assert.equal(pedido.redirect, 'error')
    assert.deepEqual(JSON.parse(pedido.body), { ticket: 'ticket&teste', plano })
  }
  const origem = { source: 'ig', medium: 'paid', campaign: 'c', content: 'criativo-1' }
  assert.deepEqual(JSON.parse(montarPedidoPalco('t', 'mensal', 'promo', origem).body), { ticket: 't', plano: 'mensal', cupom: 'PROMO', origem })
  assert.equal(montarPedidoPalco('', 'mensal'), null)
  assert.equal(montarPedidoPalco('ticket', 'toString'), null)
})

test('retira todas as ocorrências do ticket e mantém caminho, outros parâmetros e âncora', () => {
  assert.deepEqual(retirarTicket('https://trilhaviva.org/palco/vs?t=abc%2B123&origem=app&t=outro#preco'), {
    ticket: 'abc+123', tinhaTicket: true, endereco: '/palco/vs?origem=app#preco',
  })
  assert.deepEqual(retirarTicket('https://trilhaviva.org/palco/assinar?t='), {
    ticket: null, tinhaTicket: true, endereco: '/palco/assinar',
  })
  assert.deepEqual(retirarTicket('https://trilhaviva.org/palco/assinar'), {
    ticket: null, tinhaTicket: false, endereco: '/palco/assinar',
  })
})

test('checkout só redireciona para HTTPS do Mercado Pago', () => {
  const destino = 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=teste'
  assert.equal(destinoMercadoPago(destino), destino)
  assert.equal(destinoMercadoPago('http://www.mercadopago.com.br/checkout'), null)
  assert.equal(destinoMercadoPago('https://mercadopago.com.br.example.org/checkout'), null)
})

test('retorno diferencia pagamento aprovado, recusado, pendente e desconhecido', () => {
  assert.equal(retornoPalco(new URLSearchParams('status=approved')).titulo, 'Pagamento recebido.')
  assert.equal(retornoPalco(new URLSearchParams('status=rejected')).titulo, 'Pagamento não aprovado.')
  assert.equal(retornoPalco(new URLSearchParams('collection_status=in_process')).titulo, 'Pagamento pendente.')
  assert.equal(retornoPalco(new URLSearchParams()).titulo, 'Confira seu pagamento no Palco')
})
