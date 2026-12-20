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
export async function enviarTextoWapi(env, { telefone, texto }, fetchImpl = fetch, conexao = null) {
  const config = configuracaoWapi(env)
  if (!config.pronto) throw Object.assign(new Error('WhatsApp de vendas desligado.'), { status: 503 })
  const numero = telefoneSemPais(telefone)
  const mensagem = String(texto || '').trim()
  if (numero.length < 10 || numero.length > 11) throw Object.assign(new Error('Telefone inválido.'), { status: 400 })
  if (!mensagem || mensagem.length > TAMANHO_TEXTO) throw Object.assign(new Error('Texto vazio ou longo demais.'), { status: 400 })
  // Com o celular desconectado a W-API aceita o envio e só entrega quando ele volta (15-16/12/2026).
  // Só bloqueia quando ela diz connected: false; se a consulta falhar, segue com o envio.
  const instancia = conexao === null
    ? await chamar(config, 'GET', '/v1/instance/fetch-instance', null, fetchImpl).catch(() => null)
    : { connected: conexao.conectado }
  if (instancia?.connected === false) {
    throw Object.assign(new Error('W-API desconectada: celular de vendas fora da instância.'), { status: 503 })
  }
  const r = await chamar(config, 'POST', '/v1/message/send-text', { phone: telefoneComPais(numero), message: mensagem }, fetchImpl)
  return String(r?.messageId || r?.insertedId || '')
}

// { conectado, telefone } ou null quando não dá para consultar.
export async function estadoWapi(env, fetchImpl = fetch) {
  const config = configuracaoWapi(env)
  if (!config.instancia || !config.token) return null
  try {
    const r = await chamar(config, 'GET', '/v1/instance/fetch-instance', null, fetchImpl)
    return { conectado: r?.connected === true ? true : r?.connected === false ? false : null,
      telefone: r?.connectedPhone || null }
  } catch {
    return null
  }
}

// Eventos de mensagem que gravamos. "webhookReceived"/"webhookDelivery" é o formato que a W-API manda de
// verdade (visto em 12/12/2026); "message.received" é o da documentação resumida (llms.txt).
export const EVENTOS_MENSAGEM = new Set(['message.received', 'webhookReceived', 'webhookDelivery'])

const TIPOS = { conversation: 'text', extendedTextMessage: 'text', imageMessage: 'image', audioMessage: 'audio',
  videoMessage: 'video', documentMessage: 'document', stickerMessage: 'sticker', locationMessage: 'location', contactMessage: 'contact' }

// O WhatsApp às vezes manda o celular brasileiro sem o 9 (DDD + 8 dígitos): devolve com o 9.
function comNoveDigito(tel) {
  return tel.length === 10 && /[6-9]/.test(tel[2]) ? tel.slice(0, 2) + '9' + tel.slice(2) : tel
}

// Lê os dois formatos: o real ({ messageId, sender, chat, msgContent, fromMe } na raiz) e o da documentação
// ({ data: { phone, message, pushName, type } }).
function normalizar(corpo) {
  const d = corpo?.data
  if (d && typeof d === 'object') {
    return { id: d.messageId, fone: d.phone, nome: d.pushName, conteudo: d.message || {}, tipo: d.type, deMim: d.fromMe, grupo: d.isGroup, daApi: false }
  }
  if (!corpo?.msgContent && !corpo?.sender) return null
  const deMim = Boolean(corpo.fromMe)
  // Recebida: o número está em sender.id. Enviada pelo celular: o destino está em chat.id (pode vir só como @lid).
  // Com @lid, o webhook resolve o número pela tabela wapi_lids, que as mensagens recebidas preenchem.
  const fone = deMim ? corpo.chat?.id : corpo.sender?.id
  const lid = [deMim ? null : corpo.sender?.senderLid, corpo.chat?.id].find((v) => String(v || '').endsWith('@lid'))
  return { id: corpo.messageId, fone: String(fone || '').includes('@lid') ? '' : fone, nome: deMim ? null : corpo.sender?.pushName,
    conteudo: corpo.msgContent || {}, tipo: null, deMim, grupo: corpo.isGroup, daApi: Boolean(corpo.fromApi),
    lid: lid ? String(lid).slice(0, 64) : null }
}

// Payload do webhook de mensagem vira a linha de wapi_mensagens (ou null se não for para gravar).
export function mensagemDoWebhook(corpo, instanciaEsperada) {
  if (!corpo || typeof corpo !== 'object') return null
  if (instanciaEsperada && corpo.instanceId && corpo.instanceId !== instanciaEsperada) return null
  const d = normalizar(corpo)
  if (!d || d.grupo || corpo.isNewsletter) return null
  if (d.daApi) return null // enviada pelo próprio site: quem enviou já gravou
  const telefone = comNoveDigito(telefoneSemPais(d.fone))
  // Saída do celular só com @lid: telefone vazio e o lid, para o webhook procurar em wapi_lids.
  const soLid = d.deMim && !telefone && d.lid
  if (!soLid && (telefone.length < 10 || telefone.length > 11)) return null
  const m = d.conteudo
  const texto = m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption ||
    m.videoMessage?.caption || m.documentMessage?.fileName || ''
  const chave = Object.keys(TIPOS).find((k) => m[k] != null)
  const tipo = String(d.tipo || (chave ? TIPOS[chave] : 'text')).slice(0, 20)
  return {
    wapi_msg_id: d.id ? String(d.id).slice(0, 128) : null,
    telefone,
    nome_perfil: d.nome ? String(d.nome).slice(0, 80) : null,
    direcao: d.deMim ? 'saida' : 'entrada',
    tipo,
    texto: String(texto || (tipo === 'text' ? '' : `[${tipo}]`)).slice(0, 4000) || '[mensagem vazia]',
    ...(d.lid ? { lid: d.lid } : {}),
  }
}
