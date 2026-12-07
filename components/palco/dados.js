// Textos e recortes da vitrine /palco (MUDANÇAS §9). Nada daqui muda com o estado
// "em breve" / "lançado", exceto onde a função recebe `emBreve`.

export const IMAGEM_PALCO = '/img/palco-ao-vivo.webp' // 1908 x 980, print da Tela Ao Vivo v2 (06/12/2026)

export const ALT_PRINT =
  'Tela Ao Vivo do Palco tocando A Alegria do Senhor em Bm: as músicas do setlist em capas no alto, a onda com as partes Intro, Verso, Pré-refrão e Refrão, a mesa com 13 canais (CLICK TRACK e GUIDE) e o pad com as doze notas.'

// Imagens da vitrine (07/12/2026), feitas dos prints do programa no Windows pelo
// Claude Design. WebP no dobro do tamanho de exibição (vêm de assets/, como as
// outras). Topo: o Palco num notebook, uma versão para computador (16:9) e outra
// para celular (4:5, o notebook passa da borda para o print ficar maior).
// Recursos e faixa do pacote: recortes 4:3, cada um com no máximo um contorno
// vermelho de 2 px no que o texto descreve.
export const IMAGEM_TOPO = {
  computador: { src: '/img/palco-topo-computador.webp', w: 2432, h: 1368 },
  celular: { src: '/img/palco-topo-celular.webp', w: 670, h: 838 },
}

export const RECURSOS = [
  {
    t: 'A música dividida em partes',
    d: 'Intro, verso, refrão, ponte. Pule para a parte que o ministro pedir ou repita o refrão quantas vezes precisar, sem perder o tempo.',
    alt: 'Onda da música com as partes Intro, Verso, Pré-refrão, Refrão, Verso e Pré-refrão marcadas no alto, cada uma com o botão de repetir.',
    img: '/img/palco-recurso-partes.webp',
  },
  {
    t: 'Clique e guia no fone',
    d: 'Cada instrumento num canal, com volume, mudo e solo. O clique e a guia saem só para o fone da equipe; o resto vai para a mesa.',
    alt: 'Mesa de canais do Palco com BASS, CLICK TRACK, DRUMS, guitarras, FX e GUIDE, cada um com mudo, solo e volume. O canal CLICK TRACK está marcado.',
    img: '/img/palco-recurso-clique-guia.webp',
  },
  {
    t: 'Setlist do culto',
    d: 'Monte a ordem do domingo antes e toque uma atrás da outra. Tom e andamento ficam salvos em cada música.',
    alt: 'Setlist no alto da tela: as capas das músicas do culto, na ordem, com A Alegria do Senhor (Bm) tocando.',
    img: '/img/palco-recurso-setlist.webp',
  },
  {
    t: 'Pad para as transições',
    d: 'Um pad no tom da música para preencher a oração e a passagem entre um louvor e outro.',
    alt: 'Pad do programa com as doze notas, com a nota Eb ligada e marcada.',
    img: '/img/palco-recurso-pad.webp',
  },
]

// Faixa "Do pacote para o palco": a mesma lista no site e no programa.
export const PACOTE = [
  {
    img: '/img/palco-pacote-site.webp',
    legenda: 'No site, em Minhas VS',
    alt: 'Lista Minhas VS do site Trilha Viva: 1 Tm 3.16, 10 Mil Razões, 1000 Graus, 130, 5 Pães e 2 Peixinhos e 500 Graus. A música 130, do Projeto Sola, está marcada.',
  },
  {
    img: '/img/palco-pacote-palco.webp',
    legenda: 'No Palco, na Biblioteca',
    alt: 'Biblioteca do Palco, aba VS Trilha Viva: 10 Mil Razões, 1000 Graus, 130, 5 Pães e 2 Peixinhos, 500 Graus e outras. A música 130, do Projeto Sola, está marcada.',
  },
]

export const EXTRAS = [
  { t: 'Tom e andamento', d: 'Mude o tom e o BPM da música inteira, com o clique acompanhando.' },
  { t: 'Rampa', d: 'Um toque para baixar o volume aos poucos e terminar a música junto com a banda.' },
  { t: 'Funciona sem internet', d: 'Depois de ativado, o Palco toca no culto mesmo sem sinal na igreja.' },
]

export const QUEM = [
  { t: 'Quem roda a VS no culto.', d: 'Baterista, tecladista ou o técnico de som que solta a trilha e manda o clique para a banda.' },
  { t: 'Ministro e líder de louvor.', d: 'Para montar o setlist do domingo e mudar o tom na hora.' },
  { t: 'Igreja com banda pequena.', d: 'A trilha completa os instrumentos que faltam, com a guia avisando cada parte.' },
]

export const INCLUSO = [
  'Clique e guia no fone, o resto na mesa',
  'Partes da música, setlist e pad',
  'Tom e andamento em cada música',
  'Funciona sem internet',
  'Até 2 computadores',
]

export const REQUISITOS = [
  ['Sistema', 'Windows 10 ou 11, 64 bits. iOS e Android em breve.'],
  ['Interface de áudio', 'Opcional. Com ela, o clique e a guia vão só para o fone e o resto vai para a mesa.'],
  ['Internet', 'Só para vincular à nuvem: a VS que você põe no setlist baixa e fica no computador. No culto, toca sem internet.'],
  ['Computadores', 'Uma assinatura ativa até 2 computadores. Você troca em Minha conta.'],
]

// Antes do lançamento não existe página de download nem "Me avise": a resposta do
// Mac e do celular manda para a lista de espera.
export function duvidas(emBreve) {
  return [
    {
      titulo: 'Preciso ter o pacote para usar o Palco?',
      conteudo: 'Não. Sem o pacote você testa 3 dias grátis e importa as suas próprias VS. Com o pacote, o teste é de 7 dias e as 2.000 VS já aparecem dentro do Palco.',
    },
    {
      titulo: 'O pacote e o Palco são a mesma compra?',
      conteudo: 'Não. O pacote é um pagamento único pelas 2.000 VS. O Palco é uma assinatura de R$ 19,90 por mês pelo programa.',
    },
    {
      titulo: 'Funciona sem internet?',
      conteudo: 'Funciona. A internet só serve para vincular o Palco à nuvem: a VS que você põe no setlist baixa e fica no computador. No culto, ele toca sem internet.',
    },
    {
      titulo: 'Preciso de interface de áudio?',
      conteudo: 'Não é obrigatório. Com uma interface de áudio, você manda o clique e a guia só para o fone e o resto para a mesa de som.',
    },
    {
      titulo: 'Funciona no iPhone, iPad ou Android?',
      conteudo: emBreve
        ? 'Ainda não. O Palco começa no Windows 10 e 11, 64 bits. Mac e celular vêm depois: na lista de espera, escolha onde você vai usar e avisamos quando a sua versão sair.'
        : 'Ainda não. Por enquanto o Palco é para Windows 10 e 11, 64 bits. As versões para iOS e Android estão a caminho.',
    },
    {
      titulo: 'Como cancelo a assinatura?',
      conteudo: 'Na sua conta do Mercado Pago, em Assinaturas, ou pelo WhatsApp do suporte: (27) 99291-2872. O Palco continua funcionando até o fim do período que você já pagou.',
    },
  ]
}
