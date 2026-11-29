import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'

// Rota POST /api/vs-gratis: depois do cadastro, manda o evento Lead à Meta com o
// event_id do navegador e devolve `pixel`. Contato de teste não vai à Meta.
const modulo = (codigo) => 'data:text/javascript,' + encodeURIComponent(codigo)
const falsos = {
  '@/lib/d1': modulo('export const getDB = () => ({}); export const getEnv = () => ({})'),
  '@/lib/leads': modulo(`export const cabecalhosLeads = { 'Cache-Control': 'no-store' }
    export async function responderCadastroLead(req) {
      await req.json()
      return globalThis.__falhaCadastro
        ? Response.json({ ok: false, erro: 'x' }, { status: 400 })
        : Response.json({ ok: true, nome: 'Ana', link: '/vs-gratis/baixar?t=abc' })
    }`),
  '@/lib/carrinhos': modulo("export const limparTelefone = (v) => String(v).replace(/[^0-9]/g, '')"),
  '@/lib/meta': modulo(`export async function enviarEventoMeta(e) { globalThis.__eventos.push(e); return { enviado: true } }
    export const ipDoPedido = () => '1.2.3.4'
    export const lerCookiesMeta = () => ({ fbp: 'fb.1', fbc: '' })`),
  '@/lib/teste': modulo(`export const ehContatoTeste = async () => globalThis.__teste
    export async function enviarMetaSeReal(teste, evento, enviar) { return teste ? { status: 'teste' } : enviar(evento) }`),
  '@/lib/site': modulo("export const site = { url: 'https://trilhaviva.org/' }"),
}
registerHooks({
  resolve(nome, contexto, proximo) {
    if (falsos[nome]) return { shortCircuit: true, url: falsos[nome] }
    if (nome.startsWith('@/')) return { shortCircuit: true, url: pathToFileURL(resolve(nome.slice(2) + '.js')).href }
    return proximo(nome, contexto)
  },
})
const { POST } = await import('../../app/api/vs-gratis/route.js')

const pedido = (extra = {}) => new Request('https://trilhaviva.org/api/vs-gratis', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nome: 'Ana', email: 'Ana@Email.com', whatsapp: '(27) 99999-8888', consentimento: true, ...extra }),
})

test('cadastro real: Lead vai à Meta com o mesmo event_id e a resposta diz pixel: true', async () => {
  globalThis.__eventos = []
  globalThis.__teste = false
  globalThis.__falhaCadastro = false
  const r = await POST(pedido({ evento_id: 'evt-123' }))
  const corpo = await r.json()
  assert.equal(r.status, 200)
  assert.deepEqual(corpo, { ok: true, nome: 'Ana', link: '/vs-gratis/baixar?t=abc', pixel: true })
  assert.equal(globalThis.__eventos.length, 1)
  const e = globalThis.__eventos[0]
  assert.equal(e.nome, 'Lead')
  assert.equal(e.id, 'evt-123')
  assert.equal(e.email, 'ana@email.com')
  assert.equal(e.telefone, '27999998888')
  assert.equal(e.url, 'https://trilhaviva.org/vs-gratis')
})

test('contato de teste: nada vai à Meta e pixel: false', async () => {
  globalThis.__eventos = []
  globalThis.__teste = true
  globalThis.__falhaCadastro = false
  const corpo = await (await POST(pedido({ evento_id: 'evt-9' }))).json()
  assert.equal(corpo.pixel, false)
  assert.equal(corpo.ok, true)
  assert.equal(globalThis.__eventos.length, 0)
})

test('cadastro recusado: a resposta passa igual e nenhum evento sai', async () => {
  globalThis.__eventos = []
  globalThis.__teste = false
  globalThis.__falhaCadastro = true
  const r = await POST(pedido())
  assert.equal(r.status, 400)
  assert.equal((await r.json()).pixel, undefined)
  assert.equal(globalThis.__eventos.length, 0)
})
