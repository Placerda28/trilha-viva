// "Seu acesso está liberado" pelo WhatsApp, logo depois que o pagamento é
// confirmado. É a rede de segurança de quem fecha a tela do Mercado Pago sem
// voltar ao site: o botão da mensagem leva direto para a criação da senha.
//
// Mensagem fora de conversa aberta só sai por MODELO aprovado pela Meta
// (categoria Utilidade). Enquanto o modelo não for aprovado e a variável
// WA_ACESSO não for "ativo" no painel da Cloudflare, nada sai e o resto da
// compra segue igual. Sem imports com "@/": testável com node --test.
//
// Com a W-API pronta (WhatsApp de vendas), a mensagem sai PRIMEIRO por ela, em texto livre com o link e
// o convite para o Palco. Se a W-API falhar, cai no modelo da Meta como antes.
import { chamarMeta, configuracaoMeta, primeiroNome, telefoneComPais, telefoneSemPais } from './whatsapp-meta.js'
import { configuracaoWapi, enviarTextoWapi, estadoWapi } from './whatsapp-wapi.js'
import { SQL_DESCADASTRADO } from './wapi-mensagens.js'

export const MODELO_ACESSO = 'acesso_liberado'

// O texto aqui tem que ser IGUAL ao modelo aprovado pelo Paulo (12/10/2026)
// e cadastrado na Meta. O rodapé "Trilha Viva" é fixo no modelo e não vai
// no pedido.
export function textoAcesso(nome) {
  return (
    'Olá, ' + (primeiroNome(nome) || 'tudo bem') + '! Seu pagamento foi confirmado e seu acesso à Trilha Viva está liberado. ' +
    'Toque no botão abaixo para criar sua senha e começar a baixar suas multitracks. ' +
    'Se o link vencer, use “Primeiro acesso” em trilhaviva.org/entrar.'
  )
}

// Texto livre da W-API: o mesmo aviso, o link no corpo (não há botão) e o Palco. Todo comprador leva
// o pacote, então o teste do Palco é o de 7 dias.
export function textoAcessoWapi(nome, token) {
  return (
    'Olá, ' + (primeiroNome(nome) || 'tudo bem') + '! Seu pagamento foi confirmado e seu acesso à Trilha Viva está liberado. 🎶\n\n' +
    'Crie sua senha e comece a baixar suas multitracks:\n' +
    'https://trilhaviva.org/criar-senha?t=' + encodeURIComponent(String(token || '')) + '\n' +
    'Se o link vencer, use “Primeiro acesso” em trilhaviva.org/entrar.\n\n' +
    '*Novidade:* nós criamos o *Palco*, nosso próprio app para tocar as VS no culto e no ensaio, no computador com Windows. ' +
    'Você monta o setlist, pula para o refrão ou repete a ponte quando o ministro pedir, muda o tom, ' +
    'manda o clique e a guia só para o fone da banda e usa o pad nas transições. Tudo numa tela só e sem internet.\n\n' +
    'Como você tem o pacote, são *7 dias grátis* para testar, com as 2.000 VS já dentro do app: https://trilhaviva.org/palco'
  )
}

function metaLigada(env) {
  return String(env.WA_ACESSO || '').trim().toLowerCase() === 'ativo' && configuracaoMeta(env).ok
}

export function acessoPorWhatsappLigado(env = {}) {
  return configuracaoWapi(env).pronto || metaLigada(env)
}

// Botão de link com parte variável: no modelo o endereço é
// https://trilhaviva.org/criar-senha?t={{1}} e aqui vai só o código.
export function pedidoAcesso({ telefone, nome, token }, env = {}) {
  return {
    messaging_product: 'whatsapp',
    to: telefoneComPais(telefone),
    type: 'template',
    template: {
      name: String(env.WA_TEMPLATE_ACESSO || MODELO_ACESSO),
      language: { code: 'pt_BR' },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: primeiroNome(nome) || 'tudo bem' }] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: String(token || '') }] },
      ],
    },
  }
}

async function guardarAcessoPendente(db, numero, nome, token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const valido = await db.prepare(`SELECT expira_em FROM tokens WHERE token_hash = ? AND tipo = 'criar_senha'
    AND usado_em IS NULL AND expira_em > datetime('now')`).bind(hash).first()
  if (!valido) throw new Error('Link de criar senha indisponível para a fila.')
  await db.prepare(`INSERT OR IGNORE INTO wapi_acessos_pendentes
    (telefone, nome, token, expira_em) VALUES (?, ?, ?, ?)`)
    .bind(numero, String(nome || '').slice(0, 120), token, valido.expira_em).run()
}

// Nunca estoura: o aviso do Mercado Pago não pode cair por causa do WhatsApp.
// Devolve 'enviado' | 'desligado' | 'pausado' | 'sem_telefone' | 'falhou'.
export async function enviarAcessoLiberado(env, db, { telefone, nome, token }, fetchImpl = globalThis.fetch) {
  try {
    if (!acessoPorWhatsappLigado(env)) return 'desligado'
    const numero = telefoneSemPais(telefone)
    if (!/^[1-9][0-9]{9,10}$/.test(numero) || !token) return 'sem_telefone'
    // A trava geral do WhatsApp (gestão > WhatsApp > pausar) vale aqui também.
    const estado = db
      ? await db.prepare('SELECT estado FROM whatsapp_estado WHERE id = 1 LIMIT 1').first().catch(() => null)
      : null
    if (estado?.estado === 'pausado') return 'pausado'
    const saiu = db
      ? await db.prepare(SQL_DESCADASTRADO).bind(numero, 'compra').first().catch(() => null)
      : null
    if (saiu) return 'descadastrado'
    if (db && configuracaoWapi(env).pronto) {
      const rodada = await db.prepare('SELECT desconectado_desde FROM wapi_estado_rodada WHERE id = 1').first().catch(() => null)
      const conexao = rodada ? { conectado: !rodada.desconectado_desde } : await estadoWapi(env, fetchImpl)
      if (conexao?.conectado === false) {
        await guardarAcessoPendente(db, numero, nome, token)
        return 'pendente'
      }
    }
    if (configuracaoWapi(env).pronto) {
      try {
        const texto = textoAcessoWapi(nome, token)
        const idWapi = await enviarTextoWapi(env, { telefone: numero, texto }, fetchImpl)
        if (db) {
          await db
            .prepare(
              `INSERT OR IGNORE INTO wapi_mensagens (wapi_msg_id, telefone, direcao, tipo, texto, enviado_por)
               VALUES (?, ?, 'saida', 'text', ?, 'robo:acesso_liberado')`
            )
            .bind(idWapi || null, numero, texto)
            .run()
            .catch((erro) => console.error('wapi acesso gravar', erro?.message))
        }
        return 'enviado'
      } catch (erro) {
        if (db && erro.status === 503 && String(erro.message).includes('W-API desconectada')) {
          await guardarAcessoPendente(db, numero, nome, token)
          return 'pendente'
        }
        console.error('wapi acesso liberado, tentando a Meta', erro?.message || erro)
        if (!metaLigada(env)) return 'falhou'
      }
    }
    const id = await chamarMeta(env, pedidoAcesso({ telefone: numero, nome, token }, env), fetchImpl)
    if (db) {
      // Fica na conversa da gestão, como as outras mensagens que saem.
      await db
        .prepare(
          `INSERT OR IGNORE INTO whatsapp_mensagens (wa_msg_id, telefone, direcao, texto, enviado_por)
           VALUES (?, ?, 'saida', ?, 'acesso_liberado')`
        )
        .bind(id, numero, textoAcesso(nome))
        .run()
        .catch((erro) => console.error('whatsapp acesso gravar', erro?.message))
    }
    return 'enviado'
  } catch (erro) {
    console.error('whatsapp acesso liberado', erro?.message || erro)
    return 'falhou'
  }
}
