import { NextResponse } from 'next/server'
import { autenticarSenha, senhasConfiguradas } from '@/lib/senhas'
import { podeTentar, anotarTentativa } from '@/lib/clientes'
import { normalizarEmail } from '@/lib/sessao'
import { mesmaOrigem } from '@/lib/origem'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const semCache = { 'Cache-Control': 'no-store, max-age=0' }
const API = (process.env.PALCO_API || process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev').replace(/\/+$/, '')
const erro = (msg, status) => NextResponse.json({ ok: false, erro: msg }, { status, headers: semCache })

// Entra com a conta (a mesma do programa) e devolve o ticket de checkout do
// Palco. O token da Supabase fica aqui no servidor: a página só recebe o ticket,
// que vale 15 minutos e uma compra.
export async function POST(req) {
  if (!mesmaOrigem(req)) return erro('Pedido recusado.', 403)
  if (!senhasConfiguradas()) return erro('A entrada ainda não está ativa. Fale com o suporte.', 503)

  let corpo = {}
  try {
    corpo = await req.json()
  } catch {
    /* validação abaixo */
  }
  const email = normalizarEmail(corpo.email)
  const senha = String(corpo.senha || '')
  const ip = req.headers.get('cf-connecting-ip') || ''
  if (!email.includes('@') || email.length < 5 || !senha) return erro('Informe o e-mail e a senha.', 400)
  if (!(await podeTentar(email, ip))) return erro('Muitas tentativas seguidas. Espere 15 minutos e tente de novo.', 429)

  const sessao = await autenticarSenha({ email, senha })
  if (!sessao?.token) {
    await anotarTentativa({ email, ip, sucesso: false })
    return erro('E-mail ou senha incorretos.', 401)
  }
  await anotarTentativa({ email, ip, sucesso: true })

  try {
    const r = await fetch(API + '/api/assinatura/ticket', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + sessao.token, Accept: 'application/json' },
    })
    const dados = await r.json().catch(() => ({}))
    if (r.ok && typeof dados.ticket === 'string') {
      return NextResponse.json({ ok: true, ticket: dados.ticket, email }, { headers: semCache })
    }
    if (r.status === 429 || r.status === 403) return erro(dados.mensagem || 'Não consegui abrir a assinatura agora.', r.status)
    console.error('ticket palco', r.status, dados.codigo)
  } catch (err) {
    console.error('ticket palco', err?.message)
  }
  return erro('Não consegui abrir a assinatura agora. Tente de novo em instantes.', 502)
}
