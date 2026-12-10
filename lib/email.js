import { site } from '@/lib/site'
import { escapeHtml, safeUrl } from '@/lib/safe'
import { getEnv } from './d1.js'
import { montarEmailLead } from './emails-lead.js'

// Todo e-mail sai por aqui. Se as chaves não estiverem cadastradas, a função
// devolve false em silêncio em vez de estourar — quem chamou decide o que
// dizer na tela, e nunca promete e-mail que não vai sair.
export function emailConfigurado() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
}

async function enviar({ para, assunto, html, replyTo, idempotencia }) {
  const chave = process.env.RESEND_API_KEY
  const de = process.env.EMAIL_FROM
  if (!chave || !de || !para || (Array.isArray(para) && !para.length)) return false
  try {
    const corpo = { from: de, to: Array.isArray(para) ? para : [para], subject: assunto, html }
    if (replyTo) corpo.reply_to = replyTo
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + chave,
        'Content-Type': 'application/json',
        ...(idempotencia && { 'Idempotency-Key': idempotencia }),
      },
      body: JSON.stringify(corpo),
    })
    if (!res.ok) {
      console.error('resend', res.status, await res.text())
      return false
    }
    return true
  } catch (err) {
    console.error('email', err?.message)
    return false
  }
}

// Moldura única: cabeçalho, miolo e rodapé iguais em todas as mensagens.
function moldura({ titulo, texto, botao, link, rodape }) {
  const url = safeUrl(link)
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f2f3f5;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0d0d0d">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e0e2e6;border-radius:18px;overflow:hidden">
        <tr><td style="padding:32px 32px 8px">
          <p style="margin:0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8a8a8a;font-weight:700">Trilha Viva · Multitracks Gospel</p>
          <h1 style="margin:14px 0 0;font-size:26px;line-height:1.2;letter-spacing:-.03em">${titulo}</h1>
          <p style="margin:14px 0 0;font-size:15px;line-height:1.65;color:#5c5c5c">${texto}</p>
        </td></tr>
        <tr><td style="padding:24px 32px 8px">
          <a href="${url}" style="display:inline-block;background:#c40f24;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 26px;border-radius:999px">${botao}</a>
          <p style="margin:14px 0 0;font-size:12.5px;color:#8a8a8a;word-break:break-all">${url}</p>
        </td></tr>
        <tr><td style="padding:20px 32px 32px">
          <p style="margin:0;font-size:12.5px;line-height:1.6;color:#8a8a8a">${rodape}</p>
        </td></tr>
      </table>
    </td></tr>
  </table></body></html>`
}

// Depois da compra: o link que leva à criação da senha. É a rede de segurança
// de quem fechou a aba antes de criar.
// validade: o link do aviso do Mercado Pago vale 7 dias; o do "Primeiro
// acesso" (pedido pela própria pessoa), 72 horas.
export async function enviarCriarSenha({ para, nome, token, validade = '7 dias' }) {
  const saudacao = escapeHtml(nome) ? ', ' + escapeHtml(nome) : ''
  return enviar({
    para,
    assunto: 'Crie sua senha e entre no acervo Trilha Viva',
    html: moldura({
      titulo: 'Pagamento confirmado' + saudacao + '!',
      texto:
        'Falta um passo: criar a sua senha. Depois disso o acervo completo fica disponível na sua conta, com download música por música, quando você quiser.',
      botao: 'Criar minha senha',
      link: site.url + '/criar-senha?t=' + token,
      rodape:
        'Este link vale por ' + escapeHtml(validade) + ' e só pode ser usado uma vez. Se ele vencer, use "Primeiro acesso" na página de entrada com este mesmo e-mail. Guarde esta mensagem: ela é o comprovante do seu acesso vitalício.',
    }),
  })
}

// Cadastro para assinar o Palco pelo site: o link cria a senha e volta para a
// página de assinatura.
export async function enviarCriarSenhaPalco({ para, token }) {
  return enviar({
    para,
    assunto: 'Crie sua senha do Palco',
    html: moldura({
      titulo: 'Falta criar a sua senha',
      texto:
        'Clique no botão, crie a senha e você volta para a página de assinatura do Palco. Use este mesmo e-mail e senha para entrar no programa.',
      botao: 'Criar minha senha',
      link: site.url + '/criar-senha?t=' + token + '&volta=' + encodeURIComponent('/palco/assinar'),
      rodape:
        'Este link vale por 72 horas e só pode ser usado uma vez. Se você não pediu esta conta, ignore esta mensagem.',
    }),
  })
}

// "Me mande o link para o computador" (vitrine /palco). Layout próprio, da tela
// 4 do design aprovado (docs/design-palco/palco-email-link.html), em tabelas
// para o Outlook. Sem SVG: o Gmail não mostra.
export const VIDEO_PALCO = 'https://www.youtube.com/watch?v=5BZp0lyCa1M'

export async function enviarLinkPalco({ para, link, id }) {
  const url = safeUrl(link)
  const passo = (n, texto) =>
    `<tr><td width="26" valign="top" style="padding:0 0 10px;font-size:15px;line-height:1.5;font-weight:800;color:#c40f24">${n}</td><td style="padding:0 0 10px;font-size:15px;line-height:1.5">${texto}</td></tr>`
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f2f3f5;font-family:Archivo,Arial,sans-serif;color:#0d0d0d">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e0e2e6;border-top:2px solid #e5152d;border-radius:10px">
        <tr><td style="padding:36px 32px 32px">
          <p style="margin:0;font-size:19px;font-weight:800;letter-spacing:-.03em">Trilha Viva</p>
          <h1 style="margin:28px 0 0;font-size:32px;line-height:1.06;letter-spacing:-.03em;font-weight:800">Aqui está o seu Palco.</h1>
          <p style="margin:16px 0 0;font-family:'Source Serif 4',Georgia,serif;font-size:17px;line-height:1.65;color:#5c5c5c">Você pediu o link pelo celular. Abra este e-mail no computador com Windows e clique no botão abaixo para baixar e começar o teste grátis (7 dias se você tem o pacote, 3 dias se ainda não é cliente).</p>
          <p style="margin:26px 0 0"><a href="${url}" style="display:inline-block;background:#c40f24;color:#fff;text-decoration:none;font-weight:600;font-size:16px;line-height:54px;padding:0 30px;border-radius:4px">Baixar o Palco para Windows</a></p>
          <p style="margin:12px 0 0;font-size:12.5px;color:#5c5c5c;word-break:break-all">${url}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:30px;border-top:1px solid #e0e2e6">
            <tr><td colspan="2" style="padding:22px 0 12px;font-size:16px;font-weight:700">Para o primeiro domingo</td></tr>
            ${passo(1, 'Entre com este e-mail no Palco.')}
            ${passo(2, 'Importe suas VS ou escolha no acervo da Trilha Viva.')}
            ${passo(3, 'Monte o setlist e teste o clique no fone no ensaio.')}
          </table>
          <p style="margin:26px 0 0;font-size:15px;line-height:1.5"><a href="${VIDEO_PALCO}" style="color:#0d0d0d;font-weight:600;text-decoration:underline">Ver o vídeo Como usar o Palco</a></p>
          <p style="margin:26px 0 0;font-size:13.5px;line-height:1.55;color:#5c5c5c">Depois do teste, R$ 19,90 por mês. Cancele quando quiser. Dúvidas: responda este e-mail ou escreva para ${SUPORTE}.</p>
        </td></tr>
      </table>
      <p style="margin:18px 0 0;font-size:12.5px;line-height:1.5;color:#5c5c5c">Você recebeu este e-mail porque pediu o link do Palco em trilhaviva.org.</p>
    </td></tr>
  </table></body></html>`
  return enviar({
    para,
    assunto: 'Seu link para baixar o Palco no computador',
    html,
    replyTo: SUPORTE,
    idempotencia: 'palco-link/' + id,
  })
}

// Relato de problema, enviado pelo cliente logado direto para o suporte.
// Sem molde de e-mail transacional: é um aviso interno, não uma mensagem de
// marca para o cliente. O reply_to vai para quem relatou, então responder o
// e-mail já cai na caixa da pessoa certa.
const SUPORTE = 'trilhaviva.suporte@gmail.com'

export async function enviarRespostaPalco({ para, resumo, resposta, chave }) {
  const formatar = (texto) => escapeHtml(texto).replace(/\n/g, '<br>')
  const assunto = 'Palco — resposta ao seu relato'
  return enviar({
    para,
    assunto,
    replyTo: SUPORTE,
    idempotencia: 'palco/' + chave,
    html: moldura({
      titulo: assunto,
      texto: `<strong>Sua mensagem:</strong> ${formatar(resumo)}<br><br><strong>Nossa resposta:</strong><br>${formatar(resposta)}`,
      botao: 'Visitar a Trilha Viva',
      link: site.url,
      rodape: 'Se precisar de mais ajuda, responda a este e-mail.',
    }),
  })
}

export async function enviarRelatoProblema({ nome, email, descricao }) {
  const nomeSeguro = escapeHtml(nome) || '(sem nome)'
  const emailSeguro = escapeHtml(email)
  const descricaoSegura = escapeHtml(descricao).replace(/\n/g, '<br>')
  return enviar({
    para: SUPORTE,
    assunto: 'Problema relatado — ' + (nome ? nome : email),
    replyTo: email,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f2f3f5;font-family:Arial,sans-serif;color:#0d0d0d">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
        <tr><td align="center">
          <table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e0e2e6;border-radius:18px;overflow:hidden">
            <tr><td style="padding:32px">
              <p style="margin:0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8a8a8a;font-weight:700">Trilha Viva · Relato de problema</p>
              <p style="margin:18px 0 0;font-size:14px;color:#5c5c5c"><strong style="color:#0d0d0d">Nome:</strong> ${nomeSeguro}</p>
              <p style="margin:6px 0 0;font-size:14px;color:#5c5c5c"><strong style="color:#0d0d0d">E-mail:</strong> ${emailSeguro}</p>
              <p style="margin:18px 0 0;font-size:15px;line-height:1.65;color:#0d0d0d">${descricaoSegura}</p>
            </td></tr>
          </table>
        </td></tr>
      </table></body></html>`,
  })
}

export async function enviarRecuperarSenha({ para, token }) {
  return enviar({
    para,
    assunto: 'Redefinir sua senha — Trilha Viva',
    html: moldura({
      titulo: 'Redefinir sua senha',
      texto:
        'Recebemos um pedido para trocar a senha da sua conta. Se não foi você, pode ignorar esta mensagem: nada muda enquanto o link não for usado.',
      botao: 'Escolher nova senha',
      link: site.url + '/redefinir?t=' + token,
      rodape: 'Este link vale por 1 hora e só pode ser usado uma vez.',
    }),
  })
}

// O token só existe durante o cadastro; nunca vai para a fila do robô.
export async function enviarEmailLead(lead, link, { env, fetchImpl = fetch } = {}) {
  const ambiente = env || { ...getEnv(), ...process.env }
  if (!ambiente.RESEND_API_KEY || !ambiente.EMAIL_FROM || !ambiente.LEMBRETE_SEGREDO) {
    throw new Error('Envio de e-mail de lead não configurado.')
  }
  const corpo = await montarEmailLead(lead, {
    ...ambiente, SITE_URL: site.url, EMAIL_REPLY_TO: ambiente.EMAIL_REPLY_TO || site.email,
  }, 1, new URL(link, site.url).href)
  const resposta = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ambiente.RESEND_API_KEY}`, 'Content-Type': 'application/json',
      'Idempotency-Key': `lead:${lead.token_hash}:site:1`,
    },
    body: JSON.stringify(corpo), signal: AbortSignal.timeout(10000),
  })
  if (!resposta.ok) throw new Error(`Resend respondeu com HTTP ${resposta.status}`)
}

// Pedido de conta de afiliado. Sem token: a pessoa já tem senha, então só
// manda entrar. Com token: link de criar senha, que volta para a área do afiliado.
export async function enviarContaAfiliado({ para, nome, token }) {
  const volta = '&volta=' + encodeURIComponent('/minha-conta/afiliado')
  const saudacao = escapeHtml(nome) ? ', ' + escapeHtml(nome) : ''
  return enviar({
    para,
    assunto: 'Seu acesso ao programa de afiliados — Trilha Viva',
    html: moldura({
      titulo: 'Programa de afiliados' + saudacao,
      texto: token
        ? 'Para entrar na área do afiliado, crie a sua senha. Essa conta serve só para o programa de afiliados e não libera o acervo de multitracks.'
        : 'Você já tem uma conta com este e-mail. Entre com a sua senha para abrir a área do afiliado.',
      botao: token ? 'Criar minha senha' : 'Entrar',
      link: token ? site.url + '/criar-senha?t=' + token + volta : site.url + '/entrar?volta=' + encodeURIComponent('/minha-conta/afiliado'),
      rodape: token
        ? 'Este link vale por 72 horas e só pode ser usado uma vez. Se você não pediu, ignore esta mensagem.'
        : 'Se você não pediu, ignore esta mensagem: nada muda na sua conta.',
    }),
  })
}

const reais = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',')

// niveis: linhas de afiliados_niveis. O código só registra a venda; ninguém recebe desconto.
export async function enviarBoasVindasAfiliado({ para, nome, codigo, status, niveis = [] }) {
  const link = site.url.replace(/\/+$/, '') + '/?ref=' + encodeURIComponent(codigo)
  const metas = niveis
    .map(
      (n) =>
        `${escapeHtml(n.nome)}: a partir de ${Number(n.vendas_minimas)} venda(s) no mês, ${reais(Number(n.valor_por_venda_centavos))} por venda`,
    )
    .join('<br>')
  return enviar({
    para,
    assunto: 'Bem-vindo ao programa de afiliados — Trilha Viva',
    html: moldura({
      titulo: 'Cadastro recebido, ' + (escapeHtml(nome) || 'afiliado') + '!',
      texto:
        (status === 'pendente' ? 'Seu cadastro está em análise; avisamos quando for aprovado. ' : '') +
        `Seu código é <strong>${escapeHtml(codigo)}</strong>. Seu link de divulgação: ${escapeHtml(link)}<br><br>` +
        'O código só registra as suas vendas: quem compra paga o preço normal, sem desconto.' +
        (metas ? '<br><br><strong>Metas do mês</strong><br>' + metas : ''),
      botao: 'Abrir minha área',
      link: site.url + '/minha-conta/afiliado',
      rodape: 'Dúvidas? Responda este e-mail.',
    }),
  })
}

// Avisos de venda ao afiliado (enviados de registrarCompra; falha só vira log lá).
export async function enviarSubiuNivelAfiliado({ para, nome, titulo, texto }) {
  return enviar({
    para,
    assunto: `${titulo} — Trilha Viva`,
    html: moldura({
      titulo: escapeHtml(titulo),
      texto: (escapeHtml(nome) ? escapeHtml(nome) + ', ' : '') + escapeHtml(texto),
      botao: 'Ver meu mês',
      link: site.url + '/minha-conta/afiliado',
      rodape: 'O valor do mês fica disponível para saque no fechamento. Dúvidas? Responda este e-mail.',
    }),
  })
}

// Aviso aos masters: afiliado pediu saque (`para` pode ser lista). Sem ADMIN_MASTER, vai para o contato do site.
export async function enviarSaqueSolicitado({ para, nome, codigo, valorCentavos }) {
  return enviar({
    para: (Array.isArray(para) ? para.length : para) ? para : site.email,
    assunto: 'Nova solicitação de saque — Trilha Viva',
    html: moldura({
      titulo: 'Nova solicitação de saque',
      texto: `${escapeHtml(nome)} (código ${escapeHtml(codigo)}) pediu um saque de ${reais(Number(valorCentavos))}.`,
      botao: 'Ver solicitações',
      link: site.url + '/gestao/afiliados/saques',
      rodape: 'Aviso interno do programa de afiliados.',
    }),
  })
}

// mesValeCentavos: o que o mês vale pela meta de hoje (vendas válidas x valor do nível atingido).
// Venda de mês já fechado (aviso atrasado): mesFechado + valorCentavos, que já está disponível para saque.
export async function enviarVendaAfiliado({ para, nome, mesValeCentavos, vendasMes, mesFechado = false, valorCentavos = 0 }) {
  const texto = mesFechado
    ? `uma compra de um mês já fechado foi aprovada com o seu código. ${reais(Number(valorCentavos))} já estão disponíveis para saque.`
    : `uma compra acabou de ser aprovada com o seu código. Agora são ${Number(vendasMes)} ${Number(vendasMes) === 1 ? 'venda' : 'vendas'}, seu mês vale ${reais(Number(mesValeCentavos))}.`
  return enviar({
    para,
    assunto: 'Você fez uma venda! — Trilha Viva',
    html: moldura({
      titulo: 'Você fez uma venda!',
      texto: (escapeHtml(nome) ? escapeHtml(nome) + ', ' : '') + texto,
      botao: 'Abrir minha área',
      link: site.url + '/minha-conta/afiliado',
      rodape: 'Você recebe este aviso porque ativou "avisar a cada venda". Dá para desligar na sua área.',
    }),
  })
}
