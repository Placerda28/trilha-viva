import { primeiroNome } from './whatsapp-meta.js'

const nomeDe = (nome) => primeiroNome(nome) || 'tudo bem'

// Cada sequência do robô tem descadastro próprio: SAIR para a sequência da última mensagem do robô
// para aquele telefone. Sem mensagem do robô antes (ex.: respondeu a um disparo manual), vale para todas.
const SEQUENCIAS = { acesso_liberado: 'compra', pos_compra: 'palco_pos_compra', teste_ultimo_dia: 'palco_teste', teste_terminou: 'palco_teste' }

export function sequenciaDoEnvio(enviadoPor) {
  const etapa = String(enviadoPor || '').replace(/^robo:/, '')
  if (/^lead_vs_\d$/.test(etapa)) return 'leads'
  return SEQUENCIAS[etapa] || 'todas'
}

export const SQL_DESCADASTRADO = `SELECT 1 FROM wapi_descadastros WHERE telefone = ? AND sequencia IN (?, 'todas') LIMIT 1`

export function pediuParaSair(texto) {
  return /^(sair|parar|pare)$/.test(String(texto || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
}

export function textoLead(etapa, nome, link) {
  const n = nomeDe(nome)
  const textos = {
    1: `Fala, ${n}! Aqui é a Trilha Viva 🎶 Sua VS já está liberada! Esse é o primeiro passo para profissionalizar o louvor da sua igreja, e estamos aqui para te ajudar nesse propósito.\n\nAlém dela, estamos com uma promoção *IMBATÍVEL*: mais de 2.000 VS abertas por *R$ 89,90*, com acesso *VITALÍCIO*.\n\nTeste a sua e conta pra gente o que achou!`,
    2: `Olá, ${n}! Conseguiu testar a VS que liberamos pra você? Conta pra gente o que achou.\n\nSe tiver interesse, temos o pacote vitalício com mais de 2.000 VS por R$ 89,90, em pagamento único.\n\nQualquer dúvida, estamos aqui para te ajudar nesse processo.`,
    3: `${n}, imagina ter o repertório do mês inteiro pronto, com clique e guia, sem pagar por música. São 2.000 VS por R$ 89,90, com acesso para sempre.`,
    4: `${n}, esta é a nossa última mensagem por aqui. Se quiser montar seu repertório com as 2.000 multitracks da Trilha Viva, o link está abaixo. Deus abençoe o seu ministério!`,
  }
  return `${textos[etapa]}\n\n${link}\n\nSe não quiser receber mensagens, responda SAIR.`
}

export function textoPalco(etapa, nome) {
  const n = nomeDe(nome)
  if (etapa === 'pos_compra') return `Oi, ${n}! Passando para lembrar que o *Palco*, nosso app para tocar as VS no culto e no ensaio, continua esperando por você. 🎶\n\nComo você tem o pacote, são *7 dias grátis*, com as 2.000 VS já dentro do app. Teste quando quiser: https://trilhaviva.org/palco\n\nSe não quiser receber mensagens, responda SAIR.`
  if (etapa === 'teste_ultimo_dia') return `Oi, ${n}! Hoje é o último dia do seu teste do *Palco*. 🎶\n\nSe ele ajudou no culto e no ensaio, você já pode assinar e continuar usando sem parar: https://trilhaviva.org/palco/assinar\n\nSe não quiser receber mensagens, responda SAIR.`
  if (etapa === 'teste_terminou') return `Oi, ${n}! Seu teste do *Palco* terminou há alguns dias. O que você achou? Sua opinião ajuda muito a gente a melhorar o app. 🙏\n\nSe quiser voltar a usar, é só assinar: https://trilhaviva.org/palco/assinar\n\nSe não quiser receber mensagens, responda SAIR.`
  throw new Error('Etapa desconhecida')
}
