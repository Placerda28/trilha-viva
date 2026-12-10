'use client'

import { Botao } from '@/components/ds'
import PedirLink, { useAparelho } from './PedirLink'
import { BotaoBaixarPalco } from './RastreioPalco'

// Onde a vitrine /palco troca "baixar" por "me mande o link" (campanha de
// 10/12/2026): topo preto, seção de preço e fim da página. Textos do design
// aprovado (docs/design-palco/).
const TESTE = (preco) =>
  `Teste grátis: 7 dias se você tem o pacote, 3 dias se ainda não é cliente. Depois, ${preco} por mês. Cancele quando quiser. Em breve para Android e iOS.`

export function AcaoTopoPalco({ preco }) {
  const aparelho = useAparelho()
  if (aparelho === 'windows') {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-3.5">
          <BotaoBaixarPalco className="flex-[1_1_240px] sm:flex-none">Baixar e testar grátis</BotaoBaixarPalco>
          <Botao href="#preco" variante="noEscuro" tamanho="xl" className="flex-[1_1_160px] sm:flex-none">
            Ver o preço
          </Botao>
        </div>
        <p className="text-[14px] leading-[1.5] text-dark-text-3">
          Windows 10 e 11, 64 bits. Android e iOS em breve. Depois do teste, {preco} por mês. Cancele quando quiser.
        </p>
      </div>
    )
  }
  const celular = aparelho === 'celular'
  return (
    <PedirLink
      tema="escuro"
      idCampo="email-topo"
      botao="Me mande o link para o computador"
      className="max-w-[440px] rounded-lg border border-dark-frame bg-dark-surface p-5"
      titulo={
        <p className="text-[17px] font-bold leading-[1.3]">
          {celular ? 'Você está no celular. O Palco roda no computador com Windows.' : 'O Palco roda no computador com Windows.'}
        </p>
      }
      texto={
        <p className="mb-4 mt-2 text-[15px] leading-[1.5] text-dark-text-2">
          Deixe seu e-mail e a gente manda o link para baixar quando você estiver no computador
          {celular ? '' : ' com Windows'}.
        </p>
      }
    >
      <div className="mt-4 flex items-center gap-3 text-[13px] text-dark-text-3" aria-hidden="true">
        <span className="h-px flex-1 bg-dark-frame" />
        ou
        <span className="h-px flex-1 bg-dark-frame" />
      </div>
      <p className="mt-3 text-[15px] leading-[1.5] text-dark-text-2">
        <span className="sr-only">Ou </span>Abra <strong className="font-semibold text-white">trilhaviva.org/palco</strong> no
        computador e baixe o Palco por lá.
      </p>
      <p className="mt-3.5 border-t border-dark-line pt-3.5 text-[13px] leading-[1.45] text-dark-text-3">{TESTE(preco)}</p>
    </PedirLink>
  )
}

// Botão principal da seção de preço (fundo preto).
export function AcaoPrecoPalco({ className }) {
  if (useAparelho() === 'windows') {
    return (
      <BotaoBaixarPalco tamanho="lg" className={className}>
        Baixar e testar grátis
      </BotaoBaixarPalco>
    )
  }
  return (
    <Botao
      href="#email-fim"
      variante="compra"
      tamanho="lg"
      className={className}
      onClick={() => document.getElementById('email-fim')?.focus({ preventScroll: true })}
    >
      Quero testar no computador
    </Botao>
  )
}

// Fim da página: só para quem não instala ali.
export function FimPedirLink() {
  if (useAparelho() === 'windows') return null
  return (
    <section aria-labelledby="h-link-fim" className="bg-mist">
      <div className="mx-auto w-full max-w-[1280px] px-[clamp(20px,4cqi,32px)] py-8">
        <PedirLink
          tema="claro"
          idCampo="email-fim"
          botao="Me mande o link"
          className="max-w-[480px]"
          titulo={
            <h2 id="h-link-fim" className="mb-[18px] font-display text-[26px] font-bold leading-[1.08] tracking-[-0.028em]">
              Mande o link para o seu computador.
            </h2>
          }
        >
          <p className="mt-3.5 text-[15px] leading-[1.5] text-text-2">
            Ou abra <strong className="font-semibold text-ink">trilhaviva.org/palco</strong> no computador e baixe o Palco por lá.
            Android e iOS chegam em breve.
          </p>
        </PedirLink>
      </div>
    </section>
  )
}
