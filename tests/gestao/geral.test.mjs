import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { D1Local } from './_d1local.mjs'
import { somarPalcoAoPainel, vendasPalco } from '../../lib/gestao/geral.js'
import { montarSerie } from '../../lib/gestao/datas.js'

// Painel geral: Acervo + Palco. As consultas rodam contra as migrações reais do Palco.
const PASTA = process.env.PALCO_MIGRACOES || '../trilha-viva-palco/db/migrations'
const s = (iso) => Math.floor(Date.parse(iso) / 1000)

function bancoPalco() {
  const b = new DatabaseSync(':memory:')
  for (const n of readdirSync(PASTA).filter((n) => n.endsWith('.sql')).sort()) b.exec(readFileSync(`${PASTA}/${n}`, 'utf8'))
  b.exec("INSERT INTO usuarios (supabase_id, email, criado_em) VALUES ('sub1', 'u1@ex.com', 0)")
  const c = b.prepare(`INSERT INTO pagamentos_mp (pagamento_id, referencia, tipo, usuario_id, modalidade, status, valor_centavos, liquido_centavos, pago_em, criado_em, atualizado_em)
    VALUES (?, ?, ?, 1, ?, ?, ?, 0, ?, 0, 0)`)
  c.run('p1', 'r1', 'assinatura', 'mensal', 'approved', 1990, s('2026-12-18T12:00:00Z')) // hoje
  c.run('p2', 'r2', 'assinatura', 'anual', 'approved', 11990, s('2026-12-17T12:00:00Z')) // ontem
  c.run('p3', 'r3', 'vitalicio', null, 'approved', 8990, s('2026-12-05T12:00:00Z')) // Acervo no app, no mês
  c.run('p4', 'r4', 'assinatura', 'mensal', 'approved', 0, s('2026-12-18T13:00:00Z')) // aviso de valor zero: fora
  c.run('p5', 'r5', 'assinatura', 'mensal', 'rejected', 1990, s('2026-12-18T14:00:00Z')) // recusado: fora
  c.run('p6', 'r6', 'assinatura', 'mensal', 'approved', 1990, s('2026-11-20T12:00:00Z')) // período anterior
  return b
}

test('vendasPalco: hoje, ontem e mês por produto; ignora valor zero e recusado', { skip: !existsSync(PASTA) }, async () => {
  const db = new D1Local(bancoPalco())
  const r = await vendasPalco(db, { de: '2026-12-01', ate: '2026-12-18' }, { de: '2026-11-13', ate: '2026-11-30' }, new Date('2026-12-18T15:00:00Z'))
  assert.deepEqual(r.por_produto.hoje.mensal, { vendas: 1, centavos: 1990 })
  assert.deepEqual(r.por_produto.ontem.anual, { vendas: 1, centavos: 11990 })
  assert.deepEqual(r.por_produto.mes.acervo_palco, { vendas: 1, centavos: 8990 })
  assert.deepEqual(r.atual, { vendas: 3, centavos: 22970 })
  assert.deepEqual(r.anterior, { vendas: 1, centavos: 1990 })
})

test('somarPalcoAoPainel: soma totais, faixa e série sem mexer nos carrinhos do Acervo', () => {
  const periodo = { de: '2026-12-17', ate: '2026-12-18', agrupar: 'dia' }
  const painel = {
    ...periodo,
    atual: { faturamento_centavos: 8990, vendas: 1, ticket_centavos: 8990, carrinhos: 5, carrinhos_pagos: 1 },
    anterior: { faturamento_centavos: 0, vendas: 0, ticket_centavos: 0 },
    agora: { hoje: { vendas: 1, centavos: 8990 }, ontem: { vendas: 0, centavos: 0 }, mes: { vendas: 1, centavos: 8990 } },
    serie: montarSerie({ ...periodo, linhas: [{ chave: '2026-12-18', compras: 1, centavos: 8990 }] }),
  }
  const zero = { vendas: 0, centavos: 0 }
  const palco = {
    dias: [{ chave: '2026-12-18', compras: 1, centavos: 1990 }],
    atual: { vendas: 1, centavos: 1990 },
    anterior: zero,
    por_produto: {
      hoje: { mensal: { vendas: 1, centavos: 1990 }, anual: zero, acervo_palco: zero },
      ontem: { mensal: zero, anual: zero, acervo_palco: zero },
      mes: { mensal: { vendas: 1, centavos: 1990 }, anual: zero, acervo_palco: zero },
    },
  }
  const g = somarPalcoAoPainel(painel, palco)
  assert.equal(g.atual.faturamento_centavos, 10980)
  assert.equal(g.atual.vendas, 2)
  assert.equal(g.atual.ticket_centavos, 5490)
  assert.equal(g.atual.carrinhos_pagos, 1)
  assert.deepEqual(g.agora.hoje, { vendas: 2, centavos: 10980 })
  assert.deepEqual(g.por_produto.hoje.acervo, { vendas: 1, centavos: 8990 })
  assert.deepEqual(g.serie.map((x) => [x.compras, x.centavos]), [[0, 0], [2, 10980]])
  assert.equal(g.acervo_atual.faturamento_centavos, 8990)
})

test('vendasPalco soAcervo: só o Acervo comprado no app', { skip: !existsSync(PASTA) }, async () => {
  const db = new D1Local(bancoPalco())
  const r = await vendasPalco(db, { de: '2026-12-01', ate: '2026-12-18' }, { de: '2026-11-13', ate: '2026-11-30' }, new Date('2026-12-18T15:00:00Z'), { soAcervo: true })
  assert.deepEqual(r.atual, { vendas: 1, centavos: 8990 })
  assert.deepEqual(Object.keys(r.por_produto.mes), ['acervo_palco'])
  assert.deepEqual(r.anterior, { vendas: 0, centavos: 0 })
})
