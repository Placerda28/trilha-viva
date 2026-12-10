import { getDB, getEnv } from '@/lib/d1'
import { enviarLinkPalco } from '@/lib/email'
import { enviarEventoMeta, lerCookiesMeta, lerOrigemVisita } from '@/lib/meta'
import { responderPedidoLink } from '@/lib/palco-link'
import { clienteAtual } from '@/lib/sessao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function POST(req) {
  return responderPedidoLink(req, {
    db: getDB(),
    segredo: process.env.TURNSTILE_SECRET_KEY || getEnv().TURNSTILE_SECRET_KEY || '',
    ambiente: process.env.NODE_ENV,
    enviarEmail: enviarLinkPalco,
    enviarMeta: enviarEventoMeta,
    meta: lerCookiesMeta(req),
    origem: lerOrigemVisita(req)?.ultimo,
    contaAtual: clienteAtual,
  })
}
