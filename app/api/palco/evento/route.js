import { getDB } from '@/lib/d1'
import { enviarEventoMeta, ipDoPedido, lerCookiesMeta } from '@/lib/meta'
import { mesmaOrigem } from '@/lib/origem'
import { marcarBaixou } from '@/lib/palco-link'
import { eventoMetaPalco } from '@/lib/palco-meta'
import { encaminharVisitaPalco } from '@/lib/palco-visita'
import { COOKIE_ORIGEM, lerCookie, lerCookieOrigem } from '@/lib/rastreio'
import { site } from '@/lib/site'

export async function POST(req) {
  if (!req.headers.has('origin') || !mesmaOrigem(req)) return new Response(null, { status: 403 })
  let pedido
  try {
    const texto = await req.text()
    if (texto.length > 256) return new Response(null, { status: 400 })
    pedido = JSON.parse(texto)
  } catch {
    return new Response(null, { status: 400 })
  }
  const evento = eventoMetaPalco(pedido?.acao, pedido?.caminho)
  const id = pedido?.id
  if (!evento || typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) {
    return new Response(null, { status: 400 })
  }

  const meta = lerCookiesMeta(req)
  const ip = ipDoPedido(req)
  const ua = req.headers.get('user-agent')
  const url = new URL(pedido.caminho, site.url).href

  // Link do e-mail (/palco/baixar?pid=): só a primeira abertura do pedido conta (baixou_em).
  if (pedido.acao === 'link') {
    const novo = await marcarBaixou(getDB(), pedido.pid)
    if (novo) await enviarEventoMeta({ nome: evento.nome, customData: evento.dados, id, url, ip, ua, ...meta })
    return Response.json({ novo }, { headers: { 'Cache-Control': 'no-store' } })
  }

  await Promise.all([
    enviarEventoMeta({
      nome: evento.nome,
      customData: evento.dados,
      id,
      url,
      ip,
      ua,
      ...meta,
    }),
    // Só o botão de /palco/baixar leva o código v do instalador.
    pedido.caminho === '/palco/baixar' &&
      encaminharVisitaPalco({
        visita: pedido.visita,
        ...meta,
        ip,
        ua,
        origem: lerCookieOrigem(lerCookie(req.headers.get('cookie'), COOKIE_ORIGEM))?.ultimo,
      }),
  ])
  return new Response(null, { status: 204 })
}
