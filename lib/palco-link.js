import { executar, umaLinha } from './d1.js'
import { normalizarEmail } from '@/lib/sessao'
import { mesmaOrigem } from './origem.js'
import { cabecalhosLeads, verificarTurnstile } from './leads.js'
import { sha256 } from './rastreio.js'
import { site } from './site.js'
import { EVENTO_LEAD_LINK } from './palco-meta.js'

// "Me mande o link para o computador" (vitrine /palco, campanha de 10/12/2026).
// Quem está no celular deixa o e-mail; o servidor grava o pedido no D1
// (migrations/0031), manda o e-mail com o link do download e envia o Lead
// pela API de Conversões com a mesma event_id do Pixel do navegador.
// Resposta sempre { ok } ou { ok: false, erro }, como a lista de espera.
export const LIMITE_EMAIL = 3
export const LIMITE_IP = 10

const ID_PEDIDO = /^[0-9a-f]{24}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function erro(mensagem, status = 400) {
  return Response.json({ ok: false, erro: mensagem }, { status, headers: cabecalhosLeads })
}

export function idPedidoValido(id) {
  return ID_PEDIDO.test(id ?? '')
}

export function linkDoPedido(id) {
  return `${site.url}/palco/baixar?pid=${id}&utm_source=email&utm_medium=palco_link`
}

export function validarPedidoLink(corpo) {
  const c = corpo && typeof corpo === 'object' && !Array.isArray(corpo) ? corpo : {}
  const email = typeof c.email === 'string' ? normalizarEmail(c.email) : ''
  if (!email) return { erro: 'Digite o seu e-mail para receber o link.' }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { erro: 'Esse e-mail parece incompleto. Confira se tem @ e o final, como nome@gmail.com.' }
  }
  if (c.turnstile != null && typeof c.turnstile !== 'string') return { erro: 'Dados do formulário inválidos.' }
  // Sem event_id válido o Lead do servidor não deduplica com o do navegador.
  if (typeof c.eventoId !== 'string' || !UUID.test(c.eventoId)) return { erro: 'Dados do formulário inválidos.' }
  return { email, eventoId: c.eventoId }
}

function novoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
}

const curto = (v, max) => (typeof v === 'string' && v ? v.slice(0, max) : null)

// enviarEmail({ para, link, id }) => boolean; enviarMeta(dados) nunca lança.
export async function responderPedidoLink(
  req,
  { db, segredo, ambiente, buscar = fetch, enviarEmail, enviarMeta, meta = {}, origem = null, contaAtual = async () => null } = {}
) {
  if (!mesmaOrigem(req)) return erro('Origem do pedido inválida.', 403)
  let corpo
  try {
    const texto = await req.text()
    if (texto.length > 4096) return erro('Envie um formulário válido.')
    corpo = JSON.parse(texto)
  } catch {
    return erro('Envie um formulário válido.')
  }
  // { conta: true }: o aviso da área do cliente pede para o e-mail da própria
  // conta. O e-mail vem da sessão, nunca do corpo; o login substitui o Turnstile.
  const daConta = corpo?.conta === true
  if (daConta) {
    const cliente = await contaAtual()
    if (!cliente?.email || cliente.bloqueado) return erro('Entre na sua conta de novo para receber o link.', 401)
    corpo = { ...corpo, email: cliente.email }
  }
  const dados = validarPedidoLink(corpo)
  if (dados.erro) return erro(dados.erro)
  if (!db) return erro('O envio do link está indisponível agora. Abra trilhaviva.org/palco no computador para baixar.', 503)
  if (!daConta) {
    const verificacao = await verificarTurnstile(req, corpo.turnstile, segredo, ambiente, buscar)
    if (verificacao) return verificacao
  }
  const ip = (req.headers.get('cf-connecting-ip') || '').slice(0, 64)
  if (!ip && ambiente !== 'development') return erro('Não foi possível verificar sua conexão.', 503)
  const ipHash = ip ? await sha256(ip) : null
  const ua = curto(req.headers.get('user-agent'), 512)

  const id = novoId()
  try {
    // Contar e inserir na mesma instrução impede passar do limite em paralelo.
    const linha = await umaLinha(db, `INSERT INTO palco_link_pedidos
      (id, email, fbp, fbc, utm_source, utm_medium, utm_campaign, utm_content, user_agent, ip_hash)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      WHERE (SELECT COUNT(*) FROM palco_link_pedidos WHERE email = ? AND criado_em > datetime('now', '-1 hour')) < ?
        AND (? IS NULL OR (SELECT COUNT(*) FROM palco_link_pedidos WHERE ip_hash = ? AND criado_em > datetime('now', '-1 hour')) < ?)
      RETURNING id`,
      id, dados.email, curto(meta.fbp, 256), curto(meta.fbc, 256),
      curto(origem?.source, 100), curto(origem?.medium, 100), curto(origem?.campaign, 200), curto(origem?.content, 200),
      ua, ipHash,
      dados.email, LIMITE_EMAIL, ipHash, ipHash, LIMITE_IP)
    if (!linha) {
      const porEmail = await umaLinha(db,
        "SELECT COUNT(*) AS n FROM palco_link_pedidos WHERE email = ? AND criado_em > datetime('now', '-1 hour')", dados.email)
      return porEmail?.n >= LIMITE_EMAIL
        ? erro('Você já pediu o link 3 vezes na última hora. Veja a caixa de entrada e o spam, ou peça de novo daqui a uma hora.', 429)
        : erro('Muitos pedidos saíram desta conexão na última hora. Tente de novo daqui a uma hora.', 429)
    }
  } catch (falha) {
    // Inclui a tabela ainda não criada (migração não aplicada): a página segue de pé.
    console.error('palco link', falha?.message)
    return erro('Não conseguimos registrar o pedido agora. Tente de novo em alguns minutos.', 503)
  }

  const enviado = await enviarEmail({ para: dados.email, link: linkDoPedido(id), id })
  if (!enviado) {
    return erro('Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos ou abra trilhaviva.org/palco no computador.', 503)
  }
  try {
    await executar(db, "UPDATE palco_link_pedidos SET email_enviado_em = datetime('now') WHERE id = ?", id)
  } catch (falha) {
    console.error('palco link enviado', falha?.message)
  }
  await enviarMeta({
    nome: 'Lead',
    customData: EVENTO_LEAD_LINK,
    id: dados.eventoId,
    url: `${site.url}/palco`,
    email: dados.email,
    ip,
    ua,
    fbp: meta.fbp,
    fbc: meta.fbc,
  })
  return Response.json({ ok: true }, { headers: cabecalhosLeads })
}

// Quem abriu /palco/baixar?pid=... pelo e-mail. Só a primeira vez conta.
export async function marcarBaixou(db, pid) {
  if (!db || !idPedidoValido(pid)) return false
  try {
    const r = await executar(db, "UPDATE palco_link_pedidos SET baixou_em = datetime('now') WHERE id = ? AND baixou_em IS NULL", pid)
    return Boolean(r?.meta?.changes)
  } catch (falha) {
    console.error('palco link baixou', falha?.message)
    return false
  }
}
