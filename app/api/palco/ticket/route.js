import { NextResponse } from 'next/server'
import { senhasConfiguradas, tokenSemSenha } from '@/lib/senhas'
import { clienteAtual } from '@/lib/sessao'
import { mesmaOrigem } from '@/lib/origem'
import { pedirTicketPalco } from '@/lib/palco-ticket'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const semCache = { 'Cache-Control': 'no-store, max-age=0' }
const erro = (msg, status) => NextResponse.json({ ok: false, erro: msg }, { status, headers: semCache })

// Quem já entrou no site assina o Palco sem passar pela tela de entrar:
// a sessão do site vira o ticket de checkout (15 minutos, uma compra).
export async function POST(req) {
  if (!mesmaOrigem(req)) return erro('Pedido recusado.', 403)
  if (!senhasConfiguradas()) return erro('Entrada indisponível.', 503)
  const cliente = await clienteAtual()
  if (!cliente || cliente.bloqueado) return erro('Sem sessão.', 401)
  const token = await tokenSemSenha(cliente.email)
  if (!token) return erro('Sem conta de senha.', 401)
  const t = await pedirTicketPalco(token)
  if (t.ticket) return NextResponse.json({ ok: true, ticket: t.ticket, email: cliente.email }, { headers: semCache })
  return erro(t.erro, t.status)
}
