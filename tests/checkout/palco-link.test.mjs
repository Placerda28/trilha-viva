// "Me mande o link" do Palco (POST /api/palco/link): validação, limite por
// e-mail (3/h) e por IP (10/h), gravação com fbp/fbc/UTM, e-mail com o link
// do pedido, Lead na CAPI com a event_id do navegador e baixou_em.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'

registerHooks({ resolve(nome, contexto, proximo) {
  if (nome === 'next/headers') return { shortCircuit: true,
    url: 'data:text/javascript,export function cookies() { throw new Error("Não deve exigir login") }' }
  if (nome.startsWith('@/')) return { shortCircuit: true, url: pathToFileURL(resolve(nome.slice(2) + '.js')).href }
  return proximo(nome, contexto)
} })
const { responderPedidoLink, marcarBaixou, linkDoPedido, LIMITE_EMAIL, LIMITE_IP } = await import('../../lib/palco-link.js')

function montar({ comTabela = true } = {}) {
  const banco = new DatabaseSync(':memory:')
  if (comTabela) banco.exec(readFileSync('migrations/0031_palco_link_pedidos.sql', 'utf8'))
  const db = { prepare(sql) {
    const consulta = banco.prepare(sql)
    let valores = []
    return {
      bind(...v) { valores = v; return this },
      async first() { return consulta.get(...valores) || null },
      async run() { return { meta: { changes: consulta.run(...valores).changes } } },
    }
  } }
  return { banco, db }
}

const EVENTO = '3f2b8c1e-4d5a-4b6c-9d7e-1a2b3c4d5e6f'
const req = (corpo, ip = '192.0.2.1', headers = {}) => new Request('https://trilhaviva.org/api/palco/link', {
  method: 'POST',
  headers: { host: 'trilhaviva.org', 'cf-connecting-ip': ip, 'user-agent': 'iPhone', ...headers },
  body: JSON.stringify(corpo),
})

function preparar(extra = {}) {
  const emails = []
  const eventos = []
  const opcoes = {
    ambiente: 'development',
    enviarEmail: async (d) => { emails.push(d); return true },
    enviarMeta: async (d) => { eventos.push(d) },
    meta: { fbp: 'fb.1.1.123', fbc: 'fb.1.1.abc' },
    origem: { source: 'facebook', medium: 'paid', campaign: 'palco', content: 'video1' },
    ...extra,
  }
  return { emails, eventos, opcoes }
}

test('valida e-mail e event_id antes de gravar, com mensagem que diz como resolver', async () => {
  const { db, banco } = montar()
  const { opcoes, emails } = preparar()
  for (const corpo of [{ email: '', eventoId: EVENTO }, { email: 'ana@', eventoId: EVENTO }, { email: {}, eventoId: EVENTO },
    { email: 'ana@x.com' }, { email: 'ana@x.com', eventoId: 'abc' }, { email: 'ana@x.com', eventoId: EVENTO, turnstile: 1 }]) {
    const r = await responderPedidoLink(req(corpo), { db, ...opcoes })
    assert.equal(r.status, 400, JSON.stringify(corpo))
    const c = await r.json()
    assert.equal(c.ok, false)
    assert.ok(c.erro)
  }
  const r = await responderPedidoLink(req({ email: 'ana@', eventoId: EVENTO }), { db, ...opcoes })
  assert.match((await r.json()).erro, /nome@gmail\.com/)
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM palco_link_pedidos').get().n, 0)
  assert.equal(emails.length, 0)
})

test('recusa outra origem', async () => {
  const { db } = montar()
  const { opcoes } = preparar()
  const r = await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }, '192.0.2.1', { origin: 'https://mal.example' }), { db, ...opcoes })
  assert.equal(r.status, 403)
})

test('grava o pedido, manda o e-mail com o link do pedido e o Lead com a mesma event_id', async () => {
  const { db, banco } = montar()
  const { opcoes, emails, eventos } = preparar()
  const r = await responderPedidoLink(req({ email: ' Ana@Example.COM ', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { ok: true })
  assert.match(r.headers.get('cache-control'), /no-store/)
  const l = banco.prepare('SELECT * FROM palco_link_pedidos').get()
  assert.match(l.id, /^[0-9a-f]{24}$/)
  assert.equal(l.email, 'ana@example.com')
  assert.equal(l.fbp, 'fb.1.1.123')
  assert.equal(l.fbc, 'fb.1.1.abc')
  assert.equal(l.utm_source, 'facebook')
  assert.equal(l.utm_content, 'video1')
  assert.equal(l.user_agent, 'iPhone')
  assert.match(l.ip_hash, /^[0-9a-f]{64}$/)
  assert.notEqual(l.ip_hash, '192.0.2.1')
  assert.ok(l.email_enviado_em)
  assert.equal(l.baixou_em, null)
  assert.equal(emails.length, 1)
  assert.equal(emails[0].para, 'ana@example.com')
  assert.equal(emails[0].link, linkDoPedido(l.id))
  assert.match(emails[0].link, /\/palco\/baixar\?pid=[0-9a-f]{24}&utm_source=email&utm_medium=palco_link$/)
  assert.equal(eventos.length, 1)
  assert.equal(eventos[0].nome, 'Lead')
  assert.equal(eventos[0].id, EVENTO)
  assert.deepEqual(eventos[0].customData, { content_name: 'palco_link_pc', content_category: 'palco' })
  assert.equal(eventos[0].email, 'ana@example.com')
  assert.equal(eventos[0].fbp, 'fb.1.1.123')
  assert.equal(eventos[0].ip, '192.0.2.1')
})

test('o 4º pedido do mesmo e-mail na hora é recusado com 429 e mensagem clara', async () => {
  const { db, banco } = montar()
  const { opcoes, emails } = preparar()
  for (let i = 0; i < LIMITE_EMAIL; i++) {
    const r = await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }, `192.0.2.${i + 1}`), { db, ...opcoes })
    assert.equal(r.status, 200)
  }
  const r = await responderPedidoLink(req({ email: 'ANA@x.com', eventoId: EVENTO }, '192.0.2.99'), { db, ...opcoes })
  assert.equal(r.status, 429)
  assert.match((await r.json()).erro, /3 vezes na última hora/)
  assert.equal(emails.length, LIMITE_EMAIL)
  // Pedido de mais de uma hora atrás não conta.
  banco.exec("UPDATE palco_link_pedidos SET criado_em = datetime('now', '-61 minutes')")
  const depois = await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(depois.status, 200)
})

test('o 11º pedido do mesmo IP na hora é recusado', async () => {
  const { db } = montar()
  const { opcoes } = preparar()
  for (let i = 0; i < LIMITE_IP; i++) {
    const r = await responderPedidoLink(req({ email: `p${i}@x.com`, eventoId: EVENTO }), { db, ...opcoes })
    assert.equal(r.status, 200)
  }
  const r = await responderPedidoLink(req({ email: 'outro@x.com', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(r.status, 429)
  assert.match((await r.json()).erro, /desta conexão/)
})

test('e-mail que não saiu: 503, sem Lead e sem email_enviado_em', async () => {
  const { db, banco } = montar()
  const { opcoes, eventos } = preparar({ enviarEmail: async () => false })
  const r = await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(r.status, 503)
  assert.match((await r.json()).erro, /Tente de novo/)
  assert.equal(eventos.length, 0)
  assert.equal(banco.prepare('SELECT email_enviado_em FROM palco_link_pedidos').get().email_enviado_em, null)
})

test('sem tabela ou sem banco: 503 sem estourar e sem e-mail', async () => {
  const { opcoes, emails } = preparar()
  const { db } = montar({ comTabela: false })
  assert.equal((await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db, ...opcoes })).status, 503)
  assert.equal((await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db: null, ...opcoes })).status, 503)
  assert.equal(emails.length, 0)
})

test('produção sem chave do Turnstile falha fechada', async () => {
  const { db } = montar()
  const { opcoes, emails } = preparar({ ambiente: 'production', segredo: '' })
  const r = await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(r.status, 503)
  assert.equal(emails.length, 0)
})

test('pedido da conta usa o e-mail da sessão, dispensa o Turnstile e exige login', async () => {
  const { db, banco } = montar()
  const conta = { contaAtual: async () => ({ email: 'Marcos@Conta.com', bloqueado: 0 }) }
  const { opcoes, emails } = preparar({ ambiente: 'production', segredo: '', ...conta })
  const r = await responderPedidoLink(req({ conta: true, email: 'outro@mal.com', eventoId: EVENTO }), { db, ...opcoes })
  assert.equal(r.status, 200)
  assert.equal(emails[0].para, 'marcos@conta.com')
  assert.equal(banco.prepare('SELECT email FROM palco_link_pedidos').get().email, 'marcos@conta.com')

  for (const contaAtual of [async () => null, async () => ({ email: 'x@y.com', bloqueado: 1 })]) {
    const sem = preparar({ contaAtual })
    const r2 = await responderPedidoLink(req({ conta: true, eventoId: EVENTO }), { db, ...sem.opcoes })
    assert.equal(r2.status, 401)
    assert.equal(sem.emails.length, 0)
  }
})

test('palcoAtivo: teste em andamento, assinatura válida ou equipe contam; vencidos não', async () => {
  const { palcoAtivo } = await import('../../lib/palco-conta.js')
  const banco = new DatabaseSync(':memory:')
  banco.exec(`CREATE TABLE usuarios (id INTEGER PRIMARY KEY, email TEXT, papel TEXT);
    CREATE TABLE testes (usuario_id INTEGER PRIMARY KEY, tipo TEXT, inicio INTEGER, fim INTEGER);
    CREATE TABLE assinaturas_mp (referencia TEXT PRIMARY KEY, usuario_id INTEGER, estado TEXT, valido_ate INTEGER);
    INSERT INTO usuarios VALUES (1,'teste@x.com','cliente'),(2,'assina@x.com','cliente'),(3,'venceu@x.com','cliente'),
      (4,'equipe@x.com','testador'),(5,'pendente@x.com','cliente');
    INSERT INTO testes VALUES (1,'conta7',900,1100),(3,'conta3',100,500);
    INSERT INTO assinaturas_mp VALUES ('a',2,'cancelada',2000),('b',3,'ativa',800),('c',5,'pendente',5000);`)
  const db = { prepare: (sql) => ({ bind: (...v) => ({ first: async () => banco.prepare(sql).get(...v) }) }) }
  const agora = 1000
  assert.equal(await palcoAtivo(db, 'TESTE@x.com', agora), true)
  assert.equal(await palcoAtivo(db, 'assina@x.com', agora), true)
  assert.equal(await palcoAtivo(db, 'equipe@x.com', agora), true)
  assert.equal(await palcoAtivo(db, 'venceu@x.com', agora), false)
  assert.equal(await palcoAtivo(db, 'pendente@x.com', agora), false)
  assert.equal(await palcoAtivo(db, 'ninguem@x.com', agora), false)
  assert.equal(await palcoAtivo(null, 'teste@x.com', agora), null)
})

test('marcarBaixou preenche baixou_em uma vez e ignora pid inválido', async () => {
  const { db, banco } = montar()
  const { opcoes } = preparar()
  await responderPedidoLink(req({ email: 'ana@x.com', eventoId: EVENTO }), { db, ...opcoes })
  const { id } = banco.prepare('SELECT id FROM palco_link_pedidos').get()
  assert.equal(await marcarBaixou(db, 'xyz'), false)
  assert.equal(await marcarBaixou(db, id), true)
  assert.equal(await marcarBaixou(db, id), false)
  assert.ok(banco.prepare('SELECT baixou_em FROM palco_link_pedidos').get().baixou_em)
})

test('aparelhoPalco: Windows baixa; celular, iPad e Mac pedem o link', async () => {
  const { aparelhoPalco } = await import('../../lib/palco-meta.js')
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
  const galaxy = 'Mozilla/5.0 (Linux; Android 13; SM-G981B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
  assert.equal(aparelhoPalco(win), 'windows')
  assert.equal(aparelhoPalco(win, { platform: 'Windows', mobile: false }), 'windows')
  assert.equal(aparelhoPalco(galaxy, { platform: 'Android', mobile: true }), 'celular')
  assert.equal(aparelhoPalco(iphone), 'celular')
  assert.equal(aparelhoPalco(galaxy), 'celular')
  assert.equal(aparelhoPalco(mac, null, 5), 'celular')
  assert.equal(aparelhoPalco(mac, null, 0), 'outro')
  assert.equal(aparelhoPalco('Mozilla/5.0 (X11; Linux x86_64)'), 'outro')
  assert.equal(aparelhoPalco(''), 'outro')
})
