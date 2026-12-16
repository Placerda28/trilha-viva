import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { D1Local } from './_d1local.mjs'
import { listarAssinantes, listarCobrancas, listarLeadsTeste, resumoPalco, downloadsPalco, usoPalco } from '../../lib/gestao/palco-dados.js'
import { calcularFinanceiro, calcularMrr, semValores } from '../../lib/gestao/palco-metricas.js'

// As consultas rodam contra as migrações reais do Palco (repositório irmão).
const PASTA = process.env.PALCO_MIGRACOES || '../trilha-viva-palco/db/migrations'
const temPalco = existsSync(PASTA)

function bancoPalco() {
  const b = new DatabaseSync(':memory:')
  for (const n of readdirSync(PASTA).filter((n) => n.endsWith('.sql')).sort()) b.exec(readFileSync(`${PASTA}/${n}`, 'utf8'))
  return b
}

const s = (iso) => Math.floor(Date.parse(iso) / 1000)
const AGORA = s('2026-12-07T15:00:00Z')
const PERIODO = { de: '2026-12-01', ate: '2026-12-07' }

function povoar(b) {
  const u = b.prepare('INSERT INTO usuarios (supabase_id, email, criado_em) VALUES (?, ?, 0)')
  for (let i = 1; i <= 5; i++) u.run('sub' + i, `u${i}@ex.com`)
  const a = b.prepare(`INSERT INTO assinaturas_mp (referencia, usuario_id, plano, modalidade, estado, valido_ate, ativada_em, cancelada_em, criado_em)
    VALUES (?, ?, 'acervo', ?, ?, ?, ?, ?, 0)`)
  a.run('r1', 1, 'mensal', 'ativa', AGORA + 86400 * 20, s('2026-11-01T12:00:00Z'), null)
  a.run('r2', 2, 'anual', 'ativa', AGORA + 86400 * 300, s('2026-12-03T12:00:00Z'), null)
  a.run('r3', 3, 'mensal', 'cancelada', AGORA - 10, s('2026-10-01T12:00:00Z'), s('2026-12-05T12:00:00Z'))
  const c = b.prepare(`INSERT INTO pagamentos_mp (pagamento_id, referencia, tipo, usuario_id, modalidade, status, valor_centavos, liquido_centavos, pago_em, criado_em, atualizado_em)
    VALUES (?, ?, 'assinatura', ?, ?, ?, ?, ?, ?, 0, ?)`)
  c.run('p1', 'r1', 1, 'mensal', 'approved', 1990, 1891, s('2026-12-02T12:00:00Z'), s('2026-12-02T12:00:00Z'))
  c.run('p2', 'r2', 2, 'anual', 'approved', 11990, 11390, s('2026-12-03T12:00:00Z'), s('2026-12-03T12:00:00Z'))
  c.run('p3', 'r3', 3, 'mensal', 'refunded', 1990, 1891, s('2026-11-02T12:00:00Z'), s('2026-12-04T12:00:00Z'))
  // testes: u4 fez 3 dias com conta e não comprou; u2 fez 7 dias e comprou
  const t = b.prepare('INSERT INTO testes (usuario_id, tipo, inicio, fim) VALUES (?, ?, ?, ?)')
  t.run(4, 'conta3', s('2026-12-02T12:00:00Z'), s('2026-12-05T12:00:00Z'))
  t.run(2, 'conta7', s('2026-12-01T12:00:00Z'), s('2026-12-08T12:00:00Z'))
  const l = b.prepare(`INSERT INTO leads (usuario_id, nome, email, celular, origem, consentimento_ofertas, texto_consentimento_versao, criado_em, atualizado_em, aparelho_id, versao_palco, inicio, fim)
    VALUES (?, ?, ?, ?, ?, 1, '1', 0, 0, ?, ?, ?, ?)`)
  l.run(4, 'Quatro', 'u4@ex.com', '11999990004', 'palco-teste', null, null, null, null)
  const ini = s('2026-12-04T12:00:00Z')
  l.run(null, 'Sem Conta', 'U1@EX.COM', '11999990009', 'palco-teste-sem-conta', 'ap1', '1.0', ini, ini + 259200)
  b.prepare("INSERT INTO downloads_app (dia, plataforma, origem, total) VALUES ('2026-12-02', 'windows', 'site', 5), ('2026-12-03', 'windows', 'direto', 2), ('2026-11-20', 'windows', 'site', 9)").run()
  b.prepare("INSERT INTO uso_audio (usuario_id, dia, musicas, bytes) VALUES (1, '2026-12-06', 4, 0), (2, '2026-11-01', 2, 0)").run()
}

test('MRR, financeiro e corte de valores para membro', () => {
  assert.equal(calcularMrr([{ modalidade: 'mensal', valor_centavos: 1990 }, { modalidade: 'anual', valor_centavos: null }]), 1990 + Math.round(11990 / 12))
  assert.deepEqual(calcularFinanceiro({ receita: 1000, liquido: 950, estornos: 100 }), { receita: 1000, taxas: 50, estornos: 100, lucro: 850 })
  assert.deepEqual(semValores({ mrr: 1, assinantes: { ativos: 2 }, lista: [{ email: 'a', total_pago: 3 }] }), { assinantes: { ativos: 2 }, lista: [{ email: 'a' }] })
})

test('resumo do Palco com dados reais de SQLite', { skip: !temPalco && 'migrações do Palco ausentes' }, async () => {
  const b = bancoPalco()
  povoar(b)
  const db = new D1Local(b)
  const r = await resumoPalco(db, PERIODO, 'dia', AGORA)
  assert.deepEqual(r.assinantes, { ativos: 2, mensais: 1, anuais: 1, vitalicios: 0 })
  assert.equal(r.mrr, 1990 + Math.round(11990 / 12))
  assert.deepEqual(r.financeiro, { receita: 13980, taxas: 699, estornos: 1990, lucro: 11291, cobrancas: 2 })
  assert.equal(r.movimento.novos, 1)
  assert.equal(r.movimento.cancelados, 1)
  assert.equal(r.movimento.churn, 50) // 1 cancelado / 2 ativos no começo (r1 e r3)
  assert.deepEqual(r.testes['3'], { iniciados: 2, compraram: 1, conversao: 50 }) // o sem conta tem e-mail de u1, que pagou
  assert.deepEqual(r.testes['7'], { iniciados: 1, compraram: 1, conversao: 100 })
  assert.equal(r.downloads, 7)
  assert.equal(r.serie_downloads.length, 7)
  assert.equal(r.serie_receita.find((x) => x.chave === '2026-12-03').centavos, 11990)
})

test('resumo: assinatura paga e pendente conta, checkout abandonado e conta de teste não', { skip: !temPalco && 'migrações do Palco ausentes' }, async () => {
  const b = bancoPalco()
  povoar(b)
  b.prepare("INSERT INTO usuarios (supabase_id, email, criado_em) VALUES ('sub6', 'u6@ex.com', 0), ('sub7', 'Teste@Ex.com', 0)").run()
  const a = b.prepare(`INSERT INTO assinaturas_mp (referencia, usuario_id, plano, modalidade, estado, valido_ate, ativada_em, cancelada_em, criado_em)
    VALUES (?, ?, 'proprias', ?, ?, NULL, NULL, ?, 0)`)
  a.run('r6', 6, 'anual', 'pendente', null) // pagou, mas o evento da assinatura não chegou
  a.run('r7a', 7, 'mensal', 'cancelada', s('2026-12-04T12:00:00Z')) // checkout abandonado da conta de teste
  a.run('r8', 1, 'anual', 'cancelada', s('2026-12-04T13:00:00Z')) // checkout abandonado de cliente real
  const c = b.prepare(`INSERT INTO pagamentos_mp (pagamento_id, referencia, tipo, usuario_id, modalidade, status, valor_centavos, liquido_centavos, pago_em, criado_em, atualizado_em)
    VALUES (?, ?, 'assinatura', ?, ?, 'approved', ?, ?, ?, 0, 0)`)
  c.run('p6', 'r6', 6, 'anual', 11990, 11392, s('2026-12-05T12:00:00Z'))
  c.run('p7', 'r7a', 7, 'mensal', 1990, 1890, s('2026-12-05T12:00:00Z'))
  const r = await resumoPalco(new D1Local(b), PERIODO, 'dia', AGORA, [' teste@ex.com '])
  assert.deepEqual(r.assinantes, { ativos: 3, mensais: 1, anuais: 2, vitalicios: 0 })
  assert.equal(r.mrr, Math.round(1990 + 2 * 11990 / 12))
  assert.equal(r.movimento.novos, 2) // r2 e r6
  assert.equal(r.movimento.cancelados, 1) // só r3; r7a e r8 nunca foram ativadas
  assert.equal(r.financeiro.receita, 13980 + 11990) // sem os R$ 19,90 da conta de teste
  assert.equal(r.financeiro.cobrancas, 3)
  assert.equal(r.serie_novos.find((x) => x.chave === '2026-12-05').valor, 1)
})

test('listas: assinantes, cobranças, leads 3 e 7 dias, downloads e uso', { skip: !temPalco && 'migrações do Palco ausentes' }, async () => {
  const b = bancoPalco()
  povoar(b)
  const db = new D1Local(b)
  const a = await listarAssinantes(db, { estado: 'ativa' }, AGORA)
  assert.equal(a.total, 2)
  assert.equal(a.assinantes.find((x) => x.email === 'u1@ex.com').total_pago, 1990)
  assert.equal((await listarAssinantes(db, { busca: 'u3' }, AGORA)).assinantes[0].estado, 'cancelada')
  assert.equal((await listarCobrancas(db, PERIODO)).total, 2)
  const l3 = await listarLeadsTeste(db, { tipo: '3', periodo: PERIODO })
  assert.equal(l3.total, 2)
  assert.equal(l3.compraram, 1)
  assert.deepEqual(l3.leads.map((x) => [x.forma, x.nome, x.comprou]), [['app', 'Sem Conta', 1], ['conta', 'Quatro', 0]])
  const l7 = await listarLeadsTeste(db, { tipo: '7', periodo: PERIODO, busca: 'u2' })
  assert.equal(l7.total, 1)
  await assert.rejects(listarLeadsTeste(db, { tipo: '5', periodo: PERIODO }))
  const d = await downloadsPalco(db, PERIODO, 'semana')
  assert.equal(d.total, 7)
  assert.deepEqual(d.meses.map((m) => [m.mes, m.total]), [['2026-12', 7], ['2026-11', 9]])
  const u = await usoPalco(db, PERIODO, 'dia', AGORA)
  assert.equal(u.musicas, 4)
  assert.deepEqual(u.parados.map((p) => p.email), ['u2@ex.com'])
})
