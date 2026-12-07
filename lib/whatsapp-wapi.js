import { telefoneComPais, telefoneSemPais } from './whatsapp-meta.js'

// WhatsApp de VENDAS pela W-API (https://docs.w-api.app/llms.txt). O de suporte segue na API da Meta.
// Tudo fica desligado até WAPI_ATIVO = "1" e os secrets WAPI_INSTANCIA, WAPI_TOKEN e WAPI_WEBHOOK_CHAVE
// existirem (docs/PLANO-GESTAO-UNIFICADA.md §7). Desligado, nada sai e o webhook recusa tudo.

const BASE = 'https://api.w-api.app'
export const TAMANHO_TEXTO = 1000

export function configuracaoWapi(env = {}) {
  const ativo = String(env.WAPI_ATIVO || '') === '1'
  const instancia = String(env.WAPI_INSTANCIA || '').trim()
  const token = String(env.WAPI_TOKEN || '').trim()
  const chaveWebhook = String(env.WAPI_WEBHOOK_CHAVE || '').trim()
  const faltando = []
  if (!instancia) faltando.push('WAPI_INSTANCIA')
  if (!token) faltando.push('WAPI_TOKEN')
  if (chaveWebhook.length < 24) faltando.push('WAPI_WEBHOOK_CHAVE')
  return { ativo, instancia, token, chaveWebhook, faltando, pronto: ativo && faltando.length === 0 }
}

async function chamar(config, metodo, caminho, corpo, fetchImpl = fetch) {
  const url = `${BASE}${caminho}?instanceId=${encodeURIComponent(config.instancia)}`
  const res = await fetchImpl(url, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
    redirect: 'manual', // no Workers, 'error' dá TypeError
    signal: AbortSignal.timeout(10000),
  })
  const dados = await res.json().catch(() => null)
  if (!res.ok || dados?.error) {
    const erro = new Error('W-API recusou: ' + (dados?.message || res.status))
    erro.status = res.status
    throw erro
  }
  return dados
}

// Envia texto. Devolve o messageId. Lança se a W-API estiver desligada ou recusar.
export async function enviarTextoWapi(env, { telefone, texto }, fetchImpl = fetch) {
  const config = configuracaoWapi(env)
  if (!config.pronto) throw Object.assign(new Error('WhatsApp de vendas desligado.'), { status: 503 })
  const numero = telefoneSemPais(telefone)
  const mensagem = String(texto || '').trim()
  if (numero.length < 10 || numero.length > 11) throw Object.assign(new Error('Telefone inválido.'), { status: 400 })
  if (!mensagem || mensagem.length > TAMANHO_TEXTO) throw Object.assign(new Error('Texto vazio ou longo demais.'), { status: 400 })
  const r = await chamar(config, 'POST', '/v1/message/send-text', { phone: telefoneComPais(numero), message: mensagem }, fetchImpl)
  return String(r?.messageId || r?.insertedId || '')
}

// { conectado, telefone } ou null quando não dá para consultar.
export async function estadoWapi(env, fetchImpl = fetch) {
  const config = configuracaoWapi(env)
  if (!config.instancia || !config.token) return null
  try {
    const r = await chamar(config, 'GET', '/v1/instance/fetch-instance', null, fetchImpl)
    return { conectado: Boolean(r?.connected), telefone: r?.connectedPhone || null }
  } catch {
    return null
  }
}

// Payload do webhook "message.received" vira a linha de wapi_mensagens (ou null se não for para gravar).
export function mensagemDoWebhook(corpo, instanciaEsperada) {
  const d = corpo?.data
  if (!d || typeof d !== 'object') return null
  if (instanciaEsperada && corpo.instanceId && corpo.instanceId !== instanciaEsperada) return null
  if (d.isGroup) return null
  const telefone = telefoneSemPais(d.phone)
  if (telefone.length < 10 || telefone.length > 11) return null
  const m = d.message || {}
  const texto = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption ||
    m.videoMessage?.caption || m.documentMessage?.fileName || ''
  const tipo = String(d.type || 'text').slice(0, 20)
  return {
    wapi_msg_id: d.messageId ? String(d.messageId).slice(0, 128) : null,
    telefone,
    nome_perfil: d.pushName ? String(d.pushName).slice(0, 80) : null,
    direcao: d.fromMe ? 'saida' : 'entrada',
    tipo,
    texto: String(texto || (tipo === 'text' ? '' : `[${tipo}]`)).slice(0, 4000) || '[mensagem vazia]',
  }
}
