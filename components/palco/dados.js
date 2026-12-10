// Textos e recortes da vitrine /palco (MUDANÇAS §9 e campanha de 10/12/2026,
// docs/design-palco). Nada daqui muda com o estado "em breve" / "lançado",
// exceto onde a função recebe `emBreve`.

export const IMAGEM_PALCO = '/img/palco-ao-vivo.webp' // 1908 x 980, print da Tela Ao Vivo v2 (06/12/2026)

// Vídeo "Como usar o Palco" (YouTube, carregado só no clique).
export const VIDEO_ID = '5BZp0lyCa1M'

// Prints reais da Tela Ao Vivo enviados pelo Paulo (10/12/2026), recortados em 16:10
// e ampliados 2x com nitidez (scratchpad prints2/melhora.mjs).
export const PRINTS = {
  clique: {
    src: '/img/palco-mesa-lr.webp',
    srcSet: '/img/palco-mesa-lr-800.webp 800w, /img/palco-mesa-lr.webp 1638w',
    alt: 'Ajuste de uma faixa no Palco: nome, categoria, saída e lado L, C ou R, ao lado da mesa de canais.',
  },
  partes: {
    src: '/img/palco-partes-v2.webp',
    srcSet: '/img/palco-partes-v2-800.webp 800w, /img/palco-partes-v2.webp 1504w',
    alt: 'Setlist no Palco e a música dividida em partes marcadas (intro, verso, refrão, interlúdio) sobre a onda.',
  },
  tom: {
    src: '/img/palco-tom.webp',
    srcSet: '/img/palco-tom-800.webp 800w, /img/palco-tom.webp 1728w',
    alt: 'Janela Tom e andamento do Palco: tom B original com botões de menos e mais, e andamento de 50% a 150%.',
  },
}

export const CONFIANCA = [
  'Funciona sem internet depois de ativado',
  'Windows 10 e 11, em até 2 computadores',
  'Suas VS ou as 2.000 da Trilha Viva',
  'Feito para músico, não para técnico de som',
]

export const INCLUSO = [
  '7 dias grátis para quem tem o pacote, 3 dias para quem ainda não é cliente',
  'Até 2 computadores',
  'Cancele quando quiser',
]

// Antes do lançamento não existe página de download nem "Me avise": a resposta do
// Mac e do celular manda para a lista de espera.
export function duvidas(emBreve) {
  return [
    {
      titulo: 'E se cair a internet no culto?',
      conteudo: 'Nada muda. Depois de ativado, o Palco toca as VS do seu computador, sem depender de internet.',
    },
    {
      titulo: 'Preciso ter o pacote para usar o Palco?',
      conteudo: 'Não. Sem o pacote você testa 3 dias grátis e importa as suas próprias VS. Com o pacote, o teste é de 7 dias e as 2.000 VS já aparecem dentro do Palco.',
    },
    {
      titulo: 'O pacote e o Palco são a mesma compra?',
      conteudo: 'Não. O pacote é um pagamento único pelas 2.000 VS. O Palco é uma assinatura de R$ 19,90 por mês pelo programa.',
    },
    {
      titulo: 'Preciso de interface de áudio?',
      conteudo: 'Não é obrigatório. Com uma interface de áudio, você manda o clique e a guia só para o fone e o resto para a mesa de som.',
    },
    {
      titulo: 'Funciona no iPhone, iPad ou Android?',
      conteudo: emBreve
        ? 'Ainda não. O Palco começa no Windows 10 e 11, 64 bits. Mac e celular vêm depois: na lista de espera, escolha onde você vai usar e avisamos quando a sua versão sair.'
        : 'Ainda não. Por enquanto o Palco é para Windows 10 e 11, 64 bits. As versões para Android e iOS estão a caminho.',
    },
    {
      titulo: 'Como cancelo a assinatura?',
      conteudo: 'Na sua conta do Mercado Pago, em Assinaturas, ou pelo WhatsApp do suporte: (27) 99291-2872. O Palco continua funcionando até o fim do período que você já pagou.',
    },
  ]
}
