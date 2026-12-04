import { enviarRespostaPalco } from '@/lib/email'
import { caminhoRelato, FalhaPalco, responderRelato } from '@/lib/gestao/palco'
import { apiPalco, jsonPalco, rotaPalco } from '@/lib/gestao/palco-rota'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = rotaPalco(async (req, admin) => {
  const params = req.nextUrl.searchParams
  const id = params.get('id')
  const status = params.get('status') || 'novo'
  if (status !== 'novo' && status !== 'respondido') throw new FalhaPalco('Filtro inválido.', 400)

  const chamar = apiPalco(req, admin.cliente.email)
  if (id !== null) return jsonPalco({ ok: true, relato: await chamar(caminhoRelato(id)) })

  const busca = new URLSearchParams({ status })
  if (params.has('cursor')) busca.set('cursor', params.get('cursor'))
  const { relatos, proximo_cursor } = await chamar('/v1/admin/relatos?' + busca)
  return jsonPalco({ ok: true, relatos, proximo_cursor })
})

export const POST = rotaPalco(async (req, admin) => {
  const corpo = await req.json().catch(() => null)
  const resultado = await responderRelato({
    id: corpo?.id,
    texto: corpo?.resposta,
    chamar: apiPalco(req, admin.cliente.email),
    enviarEmail: enviarRespostaPalco,
  })
  return jsonPalco({ ok: true, resultado })
})
