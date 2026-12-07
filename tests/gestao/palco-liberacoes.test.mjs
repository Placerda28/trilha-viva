import { test } from 'node:test'
import assert from 'node:assert/strict'
import { montarCupom, validarLiberacao } from '../../lib/gestao/palco-liberacoes.js'
import { montarPedidoPalco } from '../../lib/palco-checkout.mjs'

test('liberação: e-mail, tipo de acesso e dias (vazio = sem fim)', () => {
  assert.deepEqual(validarLiberacao({ email: ' Ana@Ex.com ', plano: 'acervo', dias: '30' }),
    { ok: true, dados: { email: 'ana@ex.com', plano: 'acervo', dias: 30 } })
  assert.equal(validarLiberacao({ email: 'ana@ex.com', plano: 'proprias', dias: '' }).dados.dias, null)
  assert.equal(validarLiberacao({ email: 'sem-arroba', plano: 'acervo' }).campo, 'email')
  assert.equal(validarLiberacao({ email: 'a@b.c', plano: 'tudo' }).campo, 'plano')
  for (const dias of ['0', '3651', '2.5', 'abc']) {
    assert.equal(validarLiberacao({ email: 'a@b.c', plano: 'acervo', dias }).campo, 'dias', dias)
  }
})

test('cupom: R$ vira centavos, só planos mensal/anual, vazio = todas as cobranças', () => {
  const m = montarCupom({ codigo: 'palco10', tipo: 'valor', valor: '5,50', planos: ['mensal', 'acervo-vitalicio'],
    cobrancas: '', valido_ate: '2026-12-31', limite_usos: '10' })
  assert.deepEqual(m.dados, { codigo: 'PALCO10', tipo: 'valor', valor: 550, planos: ['mensal'], cobrancas: null,
    valido_ate: '2026-12-31', limite_usos: 10 })
  assert.equal(montarCupom({ tipo: 'percentual', valor: '20', cobrancas: '2', valido_ate: '2026-12-31' }).dados.cobrancas, 2)
  assert.equal(montarCupom({ valido_ate: '31/12/2026' }).campo, 'valido_ate')
})

test('pedido do checkout leva o cupom só quando há um', () => {
  assert.deepEqual(JSON.parse(montarPedidoPalco('t', 'mensal', ' palco10 ').body), { ticket: 't', plano: 'mensal', cupom: 'PALCO10' })
  assert.deepEqual(JSON.parse(montarPedidoPalco('t', 'anual').body), { ticket: 't', plano: 'anual' })
})
