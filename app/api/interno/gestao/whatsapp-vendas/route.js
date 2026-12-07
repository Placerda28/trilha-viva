import { NextResponse } from 'next/server'
import { getDB, getEnv } from '@/lib/d1'
import { mesmaOrigem } from '@/lib/origem'
import { cabecalhosPrivados, naoEncontrado, soAdmin } from '@/lib/gestao/permissao'
import { gravarRegistro } from '@/lib/gestao/registro'
import { gravarSaidaVendas, listarConversasVendas, mensagensVendas } from '@/lib/gestao/whatsapp-vendas'
import { configuracaoWapi, enviarTextoWapi, estadoWapi } from '@/lib/whatsapp-wapi'
import { telefoneSemPais } from '@/lib/whatsapp-meta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (dados, status = 200) => NextResponse.json(dados, { status, headers: cabecalhosPrivados })
const ambiente = () => ({ ...process.env, ...getEnv() })
const telefoneValido = (v) => {
  const t = telefoneSemPais(v)
  return t.length === 10 || t.length === 11 ? t : null
}

// GET: estado da ligação + conversas; com ?telefone= devolve as mensagens (e marca como lidas).
const get = async (req) => {
  const env = ambiente()
  const config = configuracaoWapi(env)
  const db = getDB()
  if (!db) return json({ ok: false, erro: 'Banco indisponível no momento.' }, 503)
  const telefone = req.nextUrl.searchParams.get('telefone')
  if (telefone !== null) {
    const t = telefoneValido(telefone)
    if (!t) return json({ ok: false, erro: 'Conversa inválida.' }, 400)
    return json({ ok: true, mensagens: await mensagensVendas(db, t) })
  }
  const conexao = config.ativo ? await estadoWapi(env) : null
  return json({
    ok: true,
    estado: { ativo: config.ativo, pronto: config.pronto, faltando: config.faltando, conexao },
    conversas: await listarConversasVendas(db),
  })
}

// POST { telefone, texto }: responde pelo número de vendas.
const post = async (req, admin) => {
  if (!mesmaOrigem(req)) return json({ ok: false, erro: 'Pedido recusado.' }, 403)
  const corpo = await req.json().catch(() => ({}))
  const telefone = telefoneValido(corpo?.telefone)
  const texto = String(corpo?.texto || '').trim()
  if (!telefone || !texto) return json({ ok: false, erro: 'Escreva a mensagem e escolha a conversa.' }, 400)
  const db = getDB()
  if (!db) return json({ ok: false, erro: 'Banco indisponível no momento.' }, 503)
  let id
  try {
    id = await enviarTextoWapi(ambiente(), { telefone, texto })
  } catch (erro) {
    const status = erro.status === 400 || erro.status === 503 ? erro.status : 502
    return json({ ok: false, erro: status === 502 ? 'A W-API não aceitou o envio agora.' : erro.message }, status)
  }
  await gravarSaidaVendas(db, { wapiMsgId: id, telefone, texto, quem: admin.cliente.email })
  await gravarRegistro(db, { quem: admin.cliente.email, acao: 'whatsapp_vendas_responder', alvo: telefone })
  return json({ ok: true })
}

export const GET = soAdmin(get)
export const POST = soAdmin(post)
export const PUT = naoEncontrado
export const PATCH = naoEncontrado
export const DELETE = naoEncontrado
