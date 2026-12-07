import { anotarTentativa, podeTentar } from '@/lib/clientes'
import { autenticarSenha } from '@/lib/senhas'
import { abrirSessaoPalco, rotaPalco } from '@/lib/gestao/palco-rota'
import { FalhaPalco } from '@/lib/gestao/palco'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const POST = rotaPalco(async (req, admin) => {
  const corpo = await req.json().catch(() => null)
  const senha = corpo?.senha
  if (typeof senha !== 'string' || !senha || senha.length > 1024) {
    throw new FalhaPalco('Informe a senha da sua conta da Gestão.', 400)
  }

  const email = admin.cliente.email
  const ip = req.headers.get('cf-connecting-ip') || ''
  if (!(await podeTentar(email, ip))) {
    throw new FalhaPalco('Muitas tentativas seguidas. Espere 15 minutos e tente de novo.', 429)
  }

  const sessao = await autenticarSenha({ email, senha })
  const sucesso = Boolean(sessao?.token && sessao.validade > 0)
  await anotarTentativa({ email, ip, sucesso })
  if (!sucesso) throw new FalhaPalco('Não consegui confirmar sua senha.', 401)
  return abrirSessaoPalco(req, email, sessao)
})
