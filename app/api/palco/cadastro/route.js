import { NextResponse } from 'next/server'
import { getDB } from '@/lib/d1'
import { acharOuCriar, criarToken } from '@/lib/clientes'
import { emailConfigurado, enviarCriarSenhaPalco } from '@/lib/email'
import { mesmaOrigem } from '@/lib/origem'
import { RESPOSTA_CADASTRO_PALCO, pedirCadastroPalco } from '@/lib/primeiro-acesso'
import { emTempoFixo } from '@/lib/tempo-fixo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const semCache = { 'Cache-Control': 'no-store, max-age=0' }

// Cria a conta de quem quer assinar o Palco pelo site: manda o link de criar
// senha. A resposta é sempre a mesma, tenha conta ou não (ver lib/primeiro-acesso.js).
export async function POST(req) {
  if (!mesmaOrigem(req)) {
    return NextResponse.json({ ok: false, erro: 'Pedido recusado.' }, { status: 403, headers: semCache })
  }
  if (!emailConfigurado()) {
    return NextResponse.json(
      { ok: false, erro: 'O envio de e-mail ainda não está ativo. Fale com o suporte.' },
      { status: 503, headers: semCache }
    )
  }

  let corpo = {}
  try {
    corpo = await req.json()
  } catch {
    /* cai na resposta padrão */
  }

  const ip = req.headers.get('cf-connecting-ip')
  await emTempoFixo('cadastro palco', async () => {
    const r = await pedirCadastroPalco(getDB(), { email: corpo.email, ip }, { acharOuCriar, criarToken, enviarCriarSenhaPalco })
    if (r === 'falhou') console.error('cadastro palco: link não enviado')
  })
  return NextResponse.json({ ok: true, mensagem: RESPOSTA_CADASTRO_PALCO }, { headers: semCache })
}
