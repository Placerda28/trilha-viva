import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { criarBanco, D1Local } from '../gestao/_d1local.mjs'
import { comprasAcervoPalco, temAcessoAcervo } from '../../lib/acervo-palco.js'
import { pedidosDoCliente } from '../../lib/conta-pedidos.js'
import { clienteDaLinha, consultarClientes, consultarClientesCsv } from '../../lib/gestao/clientes.js'
import { consultarClienteDetalhe } from '../../lib/gestao/cliente-detalhe.js'

// Contra as migrações reais do Palco (repositório irmão), como em palco-dados.test.mjs.
const PASTA = process.env.PALCO_MIGRACOES || '../trilha-viva-palco/db/migrations'
const skip = !existsSync(PASTA)

function bancos() {
  const palco = new DatabaseSync(':memory:')
  for (const n of readdirSync(PASTA).filter((n) => n.endsWith('.sql')).sort()) palco.exec(readFileSync(`${PASTA}/${n}`, 'utf8'))
  palco.exec(`INSERT INTO usuarios (id, supabase_id, email, criado_em) VALUES
      (1, 's1', 'App@Ex.com', 0), (2, 's2', 'pendente@ex.com', 0), (3, 's3', 'estornado@ex.com', 0);
    INSERT INTO compras_acervo_mp (referencia, usuario_id, preco_centavos) VALUES ('r1', 1, 8990), ('r2', 2, 8990), ('r3', 3, 8990);
    UPDATE compras_acervo_mp SET pagamento_id = '1001' WHERE referencia = 'r1';
    UPDATE compras_acervo_mp SET pagamento_id = '1003' WHERE referencia = 'r3';
    INSERT INTO estornos_acervo_mp (pagamento_id, referencia) VALUES ('1003', 'r3');
    INSERT INTO pagamentos_mp (pagamento_id, referencia, tipo, usuario_id, status, valor_centavos, pago_em, criado_em, atualizado_em)
      VALUES ('1001', 'r1', 'vitalicio', 1, 'approved', 8990, 1797869291, 0, 0)`)
  const site = criarBanco()
  site.exec(`INSERT INTO clientes (id, email) VALUES (1, 'app@ex.com'), (2, 'pendente@ex.com'), (3, 'estornado@ex.com'), (4, 'site@ex.com'), (5, 'nada@ex.com');
    INSERT INTO compras (cliente_id, stripe_session_id, valor_centavos, status, criado_em) VALUES (4, 'mp_4', 8990, 'pago', '2026-12-01 12:00:00')`)
  return { site: new D1Local(site), palco: new D1Local(palco), bruto: site, brutoPalco: palco }
}

test('acervo: compra paga no Palco libera o site; pendente, estornada ou sem compra não', { skip }, async () => {
  const { site, palco } = bancos()
  assert.equal(await temAcessoAcervo(site, palco, 1), true)
  assert.equal(await temAcessoAcervo(site, palco, 2), false)
  assert.equal(await temAcessoAcervo(site, palco, 3), false)
  assert.equal(await temAcessoAcervo(site, palco, 4), true)
  assert.equal(await temAcessoAcervo(site, palco, 5), false)
})

test('acervo: estorno no Palco tira o acesso do site; cliente bloqueado não entra', { skip }, async () => {
  const { site, palco, bruto, brutoPalco } = bancos()
  bruto.exec('UPDATE clientes SET bloqueado = 1 WHERE id = 1')
  assert.equal(await temAcessoAcervo(site, palco, 1), false)
  bruto.exec('UPDATE clientes SET bloqueado = 0 WHERE id = 1')
  brutoPalco.exec("INSERT INTO estornos_acervo_mp (pagamento_id, referencia) VALUES ('1001', 'r1')")
  assert.equal(await temAcessoAcervo(site, palco, 1), false)
})

test('acervo: Palco fora do ar não derruba quem comprou no site', { skip }, async () => {
  const { site } = bancos()
  const caido = { prepare() { throw new Error('fora do ar') } }
  assert.equal(await temAcessoAcervo(site, caido, 4), true)
  assert.equal(await temAcessoAcervo(site, caido, 1), false)
  assert.equal(await temAcessoAcervo(site, null, 1), false)
  assert.deepEqual(await comprasAcervoPalco(caido), [])
})

test('pedidos e gestão mostram a compra feita no Palco', { skip }, async () => {
  const { site, palco } = bancos()
  const doPalco = await comprasAcervoPalco(palco)
  assert.deepEqual(doPalco, [{ pagamento_id: '1001', email: 'app@ex.com', valor_centavos: 8990, criado_em: '2026-12-21 16:08:11' }])

  assert.deepEqual(await pedidosDoCliente(site, 1, await comprasAcervoPalco(palco, 'APP@ex.com')), [
    { id: '1001', criadoEm: '2026-12-21 16:08:11', valorCentavos: 8990, forma: null, status: 'pago' },
  ])

  const lista = await consultarClientes(site, { doPalco })
  assert.equal(lista.total, 2)
  const [c] = lista.linhas.map(clienteDaLinha)
  assert.equal(c.email, 'app@ex.com')
  assert.equal(c.compras, 1)
  assert.equal(c.compra.status, 'pago')
  assert.equal(c.compra.utm_source, 'Palco')
  assert.equal(lista.linhas[0].compra_origem, 'mp_1001')
  assert.equal((await consultarClientes(site, { doPalco, q: 'app@' })).total, 1)
  assert.equal((await consultarClientesCsv(site, '', doPalco)).length, 2)

  const ficha = await consultarClienteDetalhe(site, 1, { palco })
  assert.equal(ficha.compras.length, 1)
  assert.equal(ficha.compras[0].utm_source, 'Palco')
})

test('compra do Palco já copiada para o site não aparece em dobro', { skip }, async () => {
  const { site, palco, bruto } = bancos()
  bruto.exec("INSERT INTO compras (cliente_id, stripe_session_id, valor_centavos, status) VALUES (1, 'mp_1001', 8990, 'pago')")
  const doPalco = await comprasAcervoPalco(palco)
  const lista = await consultarClientes(site, { doPalco })
  assert.equal(lista.total, 2)
  assert.equal(lista.linhas.find((l) => l.id === 1).compras, 1)
  assert.equal((await pedidosDoCliente(site, 1, doPalco)).length, 1)
  assert.equal((await consultarClienteDetalhe(site, 1, { palco })).compras.length, 1)
})
