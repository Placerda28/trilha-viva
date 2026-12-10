// Textos e recortes da vitrine /palco (MUDANÇAS §9 e campanha de 10/12/2026,
// docs/design-palco). Nada daqui muda com o estado "em breve" / "lançado",
// exceto onde a função recebe `emBreve`.

export const IMAGEM_PALCO = '/img/palco-ao-vivo.webp' // 1908 x 980, print da Tela Ao Vivo v2 (06/12/2026)

// Vídeo "Como usar o Palco" (YouTube, carregado só no clique).
export const VIDEO_ID = '5BZp0lyCa1M'

// Prints reais da Tela Ao Vivo (1600 x 1000), tocando "A Alegria do Senhor" (10/12/2026).
export const PRINTS = {
  clique: {
    src: '/img/palco-clique.webp',
    srcSet: '/img/palco-clique-800.webp 800w, /img/palco-clique.webp 1600w',
    alt: 'Mesa de canais do Palco: Click Track, Guide, Bass, Drums e guitarras, cada uma com fader, mudo e solo.',
  },
  partes: {
    src: '/img/palco-partes.webp',
    srcSet: '/img/palco-partes-800.webp 800w, /img/palco-partes.webp 1600w',
    alt: 'Música A Alegria do Senhor no Palco, dividida em Intro, Verso 1, Refrão, Verso 2 e Interlúdio, com tom e onda.',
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
