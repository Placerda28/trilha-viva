import { NextResponse } from 'next/server'
import { getDB, getEnv } from '@/lib/d1'
import { consultarConversas, consultarSequencias, lerEstadoWhatsapp, marcarLida, marcarNaoLida, totaisWhatsapp } from '@/lib/gestao/whatsapp'
import { anexarRascunhos, lerEstadoIa } from '@/lib/gestao/whatsapp-rascunho'
import { mesmaOrigem } from '@/lib/origem'
import { gravarRegistro } from '@/lib/gestao/registro'
import { telefoneSemPais } from '@/lib/whatsapp-meta'
import { cabecalhosPrivados, naoEncontrado, soAdmin } from '@/lib/gestao/permissao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const get = async () => {
  const db = getDB()
  if (!db) {
    return NextResponse.json(
      { ok: false, erro: 'Banco indisponível no momento.' },
      { status: 503, headers: cabecalhosPrivados }
    )
  }
  const env = getEnv()
  const [conversas, totais, estado, sequencias, ia] = await Promise.all([
    consultarConversas(db).then((l) => anexarRascunhos(db, l)),
    totaisWhatsapp(db),
    lerEstadoWhatsapp(db),
    consultarSequencias(db),
    lerEstadoIa(db),
  ])
  return NextResponse.json(
    {
      ok: true,
      configurado: Boolean((env.WA_TOKEN || process.env.WA_TOKEN) && (env.WA_PHONE_NUMBER_ID || process.env.WA_PHONE_NUMBER_ID)),
      totais,
      estado,
      ia,
      conversas,
      sequencias,
    },
    { headers: cabecalhosPrivados }
  )
}

const LEITURA = {
  marcar_lida: { marcar: marcarLida, acao: 'whatsapp_marcar_lida' },
  marcar_nao_lida: { marcar: marcarNaoLida, acao: 'whatsapp_marcar_nao_lida' },
}

// POST { telefone, acao: 'marcar_lida' | 'marcar_nao_lida' }: abriu a conversa, ou quer a bolinha de volta.
const post = async (req, admin) => {
  if (!mesmaOrigem(req)) return naoEncontrado()
  const responder = (dados, status = 200) => NextResponse.json(dados, { status, headers: cabecalhosPrivados })
  const corpo = await req.json().catch(() => null)
  const telefone = telefoneSemPais(corpo?.telefone)
  const leitura = LEITURA[corpo?.acao]
  if (!leitura || !/^\d{10,11}$/.test(telefone)) {
    return responder({ ok: false, erro: 'Conversa inválida.' }, 400)
  }
  const db = getDB()
  if (!db) return responder({ ok: false, erro: 'Banco indisponível no momento.' }, 503)
  await leitura.marcar(db, telefone)
  await gravarRegistro(db, { quem: admin.cliente.email, acao: leitura.acao, alvo: telefone })
  return responder({ ok: true })
}

export const GET = soAdmin(get)
export const POST = soAdmin(post)
export const PUT = naoEncontrado
export const PATCH = naoEncontrado
export const DELETE = naoEncontrado
