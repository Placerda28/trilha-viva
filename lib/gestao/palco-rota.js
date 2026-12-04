import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getEnv } from '@/lib/d1'
import { cabecalhosPrivados, soAdmin } from '@/lib/gestao/permissao'
import { mesmaOrigem } from '@/lib/origem'
import { FalhaPalco } from './palco'

const COOKIE = 'tv_palco'

export function jsonPalco(dados, status = 200) {
  return NextResponse.json(dados, { status, headers: cabecalhosPrivados })
}

export function rotaPalco(handler) {
  return soAdmin(async (req, admin) => {
    if (req.method === 'POST' && !mesmaOrigem(req)) {
      return jsonPalco({ ok: false, erro: 'Pedido recusado.' }, 403)
    }
    try {
      return await handler(req, admin)
    } catch (erro) {
      if (erro instanceof FalhaPalco) {
        return jsonPalco({ ok: false, erro: erro.message, emailEnviado: erro.emailEnviado }, erro.status)
      }
      return jsonPalco({ ok: false, erro: 'Não consegui acessar o suporte do Palco agora. Tente de novo.' }, 502)
    }
  })
}

function assinatura(req, email, token) {
  const chave = process.env.SUPABASE_SECRET_KEY
  if (!chave) throw new FalhaPalco('A autenticação do Palco está indisponível.', 503)
  return createHmac('sha256', chave)
    .update(JSON.stringify(['sessao-palco', req.cookies.get('tv_sessao').value, email, token]))
    .digest('hex')
}

export function abrirSessaoPalco(req, email, { token, validade }) {
  const res = jsonPalco({ ok: true })
  res.cookies.set(COOKIE, token + ':' + assinatura(req, email, token), {
    httpOnly: true, secure: true, sameSite: 'strict', path: '/api',
    maxAge: Math.min(3600, validade),
  })
  return res
}

export function apiPalco(req, email) {
  const [token, mac] = (req.cookies.get(COOKIE)?.value || '').split(':')
  if (!token || !/^[a-f0-9]{64}$/.test(mac || '') ||
      !timingSafeEqual(Buffer.from(mac), Buffer.from(assinatura(req, email, token)))) {
    throw new FalhaPalco('Confirme sua senha para acessar os relatos do Palco.', 401)
  }

  const env = getEnv()
  const base = new URL(env.PALCO_API || process.env.PALCO_API ||
    env.NEXT_PUBLIC_PALCO_API || process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev')
  if (base.protocol !== 'https:') throw new FalhaPalco('O endereço do Palco precisa usar HTTPS.', 503)

  return async (caminho, corpo) => {
    const res = await fetch(new URL(caminho, base), {
      method: corpo ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: 'no-store',
      redirect: 'error',
    })
    if (res.status === 401) throw new FalhaPalco('A sessão do Palco expirou. Confirme sua senha e tente de novo.', 401)
    if (res.status === 403) throw new FalhaPalco('Seu e-mail não tem permissão de administrador no Palco.', 403)
    if (res.status === 404) throw new FalhaPalco('Relato não encontrado no Palco.', 410)
    if (!res.ok) throw new FalhaPalco('O Palco não conseguiu atender ao pedido agora.', 502)
    return res.json()
  }
}
