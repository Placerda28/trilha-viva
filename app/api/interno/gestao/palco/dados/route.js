import { caminhoVistaPalco, FalhaPalco } from '@/lib/gestao/palco'
import { apiPalco, jsonPalco, rotaPalco } from '@/lib/gestao/palco-rota'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Números do Palco (assinantes, mensalidades, leads dos testes). Só lê; os dados ficam no Worker do Palco.
export const GET = rotaPalco(async (req, admin) => {
  const caminho = caminhoVistaPalco(req.nextUrl.searchParams.get('vista'))
  const chamar = apiPalco(req, admin.cliente.email)
  try {
    return jsonPalco({ ok: true, ...(await chamar(caminho)) })
  } catch (erro) {
    if (erro instanceof FalhaPalco && erro.status === 410) {
      throw new FalhaPalco('Esta tela ainda não foi publicada no Palco.', 503)
    }
    throw erro
  }
})
