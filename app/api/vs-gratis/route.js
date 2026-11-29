import { getDB, getEnv } from '@/lib/d1'
import { responderCadastroLead, cabecalhosLeads } from '@/lib/leads'
import { limparTelefone } from '@/lib/carrinhos'
import { enviarEventoMeta, ipDoPedido, lerCookiesMeta } from '@/lib/meta'
import { ehContatoTeste, enviarMetaSeReal } from '@/lib/teste'
import { site } from '@/lib/site'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req) {
  const db = getDB()
  // O corpo é lido de novo depois (o cadastro consome o original).
  const copia = req.clone()
  const resposta = await responderCadastroLead(req, {
    db,
    segredo: process.env.TURNSTILE_SECRET_KEY || getEnv().TURNSTILE_SECRET_KEY || '',
    ambiente: process.env.NODE_ENV,
  })
  if (resposta.status !== 200) return resposta
  return comEventoLead(copia, resposta, db)
}

// Evento Lead para a Meta (29/11, funil do Instagram): pelo servidor, com o mesmo
// event_id que o navegador manda no Pixel (a Meta junta os dois). Contato de teste
// não vai à Meta e recebe `pixel: false`, para o navegador também não disparar.
// Falha aqui nunca derruba o cadastro: o lead já foi gravado.
async function comEventoLead(copia, resposta, db) {
  const cadastro = await resposta.json()
  let pixel = false
  try {
    const corpo = await copia.json()
    const email = String(corpo.email || '').trim().toLowerCase()
    const telefone = limparTelefone(String(corpo.whatsapp || ''))
    const teste = await ehContatoTeste(db, { email, telefone })
    const eventoId = (typeof corpo.evento_id === 'string' ? corpo.evento_id.slice(0, 64) : '') || crypto.randomUUID()
    await enviarMetaSeReal(teste, {
      nome: 'Lead',
      id: eventoId,
      email,
      telefone,
      nomeCliente: String(corpo.nome || '').trim().slice(0, 80),
      ...lerCookiesMeta(copia),
      ip: ipDoPedido(copia),
      ua: (copia.headers.get('user-agent') || '').slice(0, 400),
      url: `${site.url.replace(/\/+$/, '')}/vs-gratis`,
    }, enviarEventoMeta)
    pixel = !teste
  } catch (falha) {
    console.error('vs grátis evento Lead', falha?.message)
  }
  return Response.json({ ...cadastro, pixel }, { headers: cabecalhosLeads })
}
