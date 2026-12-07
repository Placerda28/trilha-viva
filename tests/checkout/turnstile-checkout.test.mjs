// consultarTurnstile (usado em outros formulários) e o checkout do acervo,
// que não pede mais anti-robô.
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'
import { novoDb } from '../afiliados/_base.mjs'
import { consultarTurnstile } from '../../lib/turnstile.js'

const modulo = (codigo) => 'data:text/javascript,' + encodeURIComponent(codigo)
const falsos = {
  'next/server': modulo('export const NextResponse = Response'),
  '@/lib/d1': modulo('export const getDB = () => globalThis.__db; export const getEnv = () => ({})'),
  '@/lib/stripe': modulo('export const getStripe = () => null; export const PRODUCT_NAME = "Pacote"'),
  '@/lib/site': modulo("export const site = { price: 89.9, url: 'https://trilhaviva.org' }"),
  '@/lib/mercadopago': modulo(`export const provedorAtivo = () => 'mercadopago'
    export async function criarPreferencia(d) { globalThis.__preferencias.push(d); return 'https://mp.test/pagar' }`),
  '@/lib/meta': modulo(`export const enviarEventoMeta = async () => ({ status: 'ok' })
    export const ipDoPedido = () => '1.2.3.4'
    export const lerCookiesMeta = () => ({ fbp: '', fbc: '' })
    export const lerOrigemVisita = () => null`),
  '@/lib/carrinhos': modulo(`export const gravarCarrinho = async () => { globalThis.__carrinhos += 1 }
    export const limparTelefone = (v) => String(v || '').replace(/\\D/g, '')
    export const limparUtm = () => ({ source: '', medium: '', campaign: '', content: '' })
    export const nomeValido = (n) => Boolean(n)
    export const origemDoCarrinho = () => 'direto'
    export const telefoneValido = (v) => String(v || '').replace(/\\D/g, '').length >= 10`),
  '@/lib/teste': modulo('export const ehContatoTeste = async () => false; export const enviarMetaSeReal = async () => ({ status: "ok" })'),
}
registerHooks({
  resolve(nome, contexto, proximo) {
    if (falsos[nome]) return { shortCircuit: true, url: falsos[nome] }
    if (nome.startsWith('@/')) return { shortCircuit: true, url: pathToFileURL(resolve(nome.slice(2) + '.js')).href }
    return proximo(nome, contexto)
  },
})
const { POST } = await import('../../app/api/checkout/route.js')

const URL_SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const pedido = (token, ip) => new Request('https://trilhaviva.org/api/checkout', {
  method: 'POST',
  headers: { 'cf-connecting-ip': ip },
  body: JSON.stringify({ nome: 'Ana', email: 'ana@example.com', telefone: '27988887777', ...(token === undefined ? {} : { turnstile: token }) }),
})
// Resposta falsa da Cloudflare: 'ok', 'invalido', 'outro-host' ou 'fora'.
function cloudflare(modo) {
  globalThis.fetch = async (url) => {
    assert.equal(url, URL_SITEVERIFY)
    if (modo === 'fora') throw new Error('rede')
    const hostname = modo === 'outro-host' ? 'golpe.example' : 'trilhaviva.org'
    return { ok: true, json: async () => ({ success: modo !== 'invalido', hostname }) }
  }
}

test('consultarTurnstile: sem token, inválido, de outro site, fora do ar e ok', async () => {
  const req = pedido()
  assert.equal(await consultarTurnstile(req, '', 's'), 'sem_token')
  assert.equal(await consultarTurnstile(req, 'x'.repeat(2049), 's'), 'sem_token')
  for (const [modo, esperado] of [['invalido', 'invalido'], ['outro-host', 'invalido'], ['fora', 'indisponivel'], ['ok', 'ok']]) {
    cloudflare(modo)
    assert.equal(await consultarTurnstile(req, 'tok', 's'), esperado, modo)
  }
})

// Desde 07/12/2026 o checkout do acervo não pede anti-robô: travava compradores.
test('checkout com a chave configurada: segue a venda sem token e sem consultar a Cloudflare', async () => {
  const original = globalThis.fetch
  process.env.TURNSTILE_SECRET_KEY = 'segredo'
  process.env.NEXT_PUBLIC_SITE_URL = 'https://trilhaviva.org'
  globalThis.fetch = async () => { throw new Error('não devia chamar a Cloudflare') }
  try {
    globalThis.__db = novoDb()
    globalThis.__preferencias = []
    globalThis.__carrinhos = 0
    const res = await POST(pedido(undefined, '10.0.0.1'))
    const corpo = await res.json()
    assert.equal(res.status, 200)
    assert.equal(corpo.url, 'https://mp.test/pagar')
  } finally {
    delete process.env.TURNSTILE_SECRET_KEY
    globalThis.fetch = original
  }
})

test('checkout sem a chave (dev e testes antigos): segue sem pedir token', async () => {
  globalThis.__db = novoDb()
  globalThis.__preferencias = []
  globalThis.__carrinhos = 0
  const res = await POST(pedido(undefined, '10.0.1.1'))
  assert.equal(res.status, 200)
})
