import { NextResponse } from 'next/server'
import { getDB, getEnv } from '@/lib/d1'
import { mesmaOrigem } from '@/lib/origem'
import { cabecalhosPrivados, naoEncontrado, soAdmin } from '@/lib/gestao/permissao'
import { gravarRegistro } from '@/lib/gestao/registro'
import { gravarSaidaVendas, listarConversasVendas, marcarLidaVendas, marcarNaoLidaVendas, totaisVendas } from '@/lib/gestao/whatsapp-vendas'
import { consultarSequenciasVendas, lerRodadaWapi } from '@/lib/gestao/whatsapp-vendas-robo'
import { lerEstadoWhatsapp } from '@/lib/gestao/whatsapp'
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

// GET: estado da ligação, conversas e totais.
const get = async () => {
  const env = ambiente()
  const config = configuracaoWapi(env)
  const db = getDB()
  if (!db) return json({ ok: false, erro: 'Banco indisponível no momento.' }, 503)
  const conexao = config.ativo ? await estadoWapi(env) : null
  const [conversas, totais, sequencias, pausa, rodada] = await Promise.all([
    listarConversasVendas(db), totaisVendas(db), consultarSequenciasVendas(db), lerEstadoWhatsapp(db), lerRodadaWapi(db),
  ])
  return json({
    ok: true,
    estado: { ativo: config.ativo, pronto: config.pronto, faltando: config.faltando, conexao },
    conversas,
    totais,
    sequencias,
    pausa,
    rodada,
  })
}

const LEITURA = {
  marcar_lida: { marcar: marcarLidaVendas, acao: 'whatsapp_vendas_marcar_lida' },
  marcar_nao_lida: { marcar: marcarNaoLidaVendas, acao: 'whatsapp_vendas_marcar_nao_lida' },
}

// POST { telefone, texto }: responde pelo número de vendas. Com `acao`, marca a conversa como lida ou não lida.
const post = async (req, admin) => {
  if (!mesmaOrigem(req)) return json({ ok: false, erro: 'Pedido recusado.' }, 403)
  const corpo = await req.json().catch(() => ({}))
  const telefone = telefoneValido(corpo?.telefone)
  const leitura = LEITURA[corpo?.acao]
  if (leitura) {
    if (!telefone) return json({ ok: false, erro: 'Conversa inválida.' }, 400)
    const db = getDB()
    if (!db) return json({ ok: false, erro: 'Banco indisponível no momento.' }, 503)
    await leitura.marcar(db, telefone)
    await gravarRegistro(db, { quem: admin.cliente.email, acao: leitura.acao, alvo: telefone })
    return json({ ok: true })
  }
  const texto = String(corpo?.texto || '').trim()
  if (!telefone || !texto || texto.length > 1000) return json({ ok: false, erro: 'Escreva até 1.000 caracteres e escolha a conversa.' }, 400)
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
