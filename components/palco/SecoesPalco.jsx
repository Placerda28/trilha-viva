import { Icone, ListaSanfona } from '@/components/ds'
import PacoteAcao from './PacoteAcao'
import { CONFIANCA, PRINTS, duvidas } from './dados'

// Seções de texto da vitrine /palco (campanha de 10/12/2026, docs/design-palco):
// faixa de confiança, dores e dúvidas. Servidor, sem estado. O preço e os
// requisitos ficam em Planos.jsx. scroll-mt-20 deixa a âncora abaixo do cabeçalho fixo.
const SECAO = 'mx-auto w-full max-w-[1280px] px-[clamp(20px,4cqi,32px)]'
export const H2 = 'font-semi-condensed text-[clamp(32px,4.4cqi,52px)] font-[750] leading-[1.02] tracking-[-0.02em] [text-wrap:balance]'
const H3 = 'font-semi-condensed text-[22px] font-bold leading-[1.15] tracking-[-0.02em] [text-wrap:balance]'
const TEXTO = 'font-read text-[17px] leading-[1.65] text-text-2 [text-wrap:pretty]'

export function Confianca() {
  return (
    <section aria-label="Por que o Palco" className="border-b border-line">
      <ul className={`${SECAO} flex flex-col gap-3 py-6 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-8 sm:gap-y-4`}>
        {CONFIANCA.map((c) => (
          <li key={c} className="flex items-start gap-3 text-[16px] font-semibold leading-[1.4]">
            <Icone nome="check" tamanho={18} traco={2} className="mt-0.5 flex-none text-red-text" />
            {c}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Print({ print }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={print.src}
      srcSet={print.srcSet}
      sizes="(min-width: 1080px) 600px, calc(100vw - 40px)"
      alt={print.alt}
      width="1600"
      height="1000"
      loading="lazy"
      decoding="async"
      className="aspect-[16/10] h-auto w-full min-w-0 flex-[1_1_520px] rounded-lg border border-mist-deep bg-ink"
    />
  )
}

export function Dores() {
  return (
    <section aria-labelledby="h-dores" className="bg-mist">
      <div className={`${SECAO} flex flex-col gap-9 py-[clamp(36px,7cqi,88px)] lg:gap-[72px]`}>
        <h2 id="h-dores" className={`${H2} max-w-[18ch]`}>Feito para o que dá errado no domingo.</h2>

        <article id="daw" className="flex scroll-mt-20 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-12 lg:rounded-lg lg:bg-ink lg:p-12 lg:text-white">
          <h3 className={`${H3} lg:flex-[1_1_360px] lg:text-[40px] lg:leading-[1.04]`}>Cansou de DAW cheia de botão?</h3>
          <p className={`${TEXTO} lg:flex-[1_1_420px] lg:text-[19px] lg:text-dark-text-2`}>
            O Palco não é programa de estúdio adaptado. Foi feito só para tocar VS ao vivo: abre, escolhe o setlist e dá o play. Pronto para o músico usar, sem curso de produção musical.
          </p>
        </article>

        <article id="clique" className="flex scroll-mt-20 flex-wrap items-center gap-3 lg:gap-12">
          <Print print={PRINTS.clique} />
          <div className="flex flex-[1_1_360px] flex-col gap-3">
            <h3 className={`${H3} lg:text-[31px]`}>O clique vazando para a igreja inteira?</h3>
            <p className={TEXTO}>
              Clique e guia vão só para o fone da banda. O resto da VS vai para a mesa. Escolha o lado L, C ou R de cada faixa e, com uma interface de áudio, a separação fica pronta em um minuto.
            </p>
          </div>
        </article>

        <article id="partes" className="flex scroll-mt-20 flex-wrap items-center gap-3 lg:flex-row-reverse lg:gap-12">
          <Print print={PRINTS.partes} />
          <div className="flex flex-[1_1_360px] flex-col gap-3">
            <h3 className={`${H3} lg:text-[31px]`}>A banda se perdeu?</h3>
            <p className={TEXTO}>A música vem dividida em partes. Um toque e você vai para o refrão ou repete a ponte, na hora certa.</p>
          </div>
        </article>

        <article id="tom" className="flex scroll-mt-20 flex-wrap items-center gap-3 lg:gap-12">
          <Print print={PRINTS.tom} />
          <div className="flex flex-[1_1_360px] flex-col gap-3">
            <h3 className={`${H3} lg:text-[31px]`}>O cantor pediu outro tom?</h3>
            <p className={TEXTO}>Mude o tom e o andamento antes de dar o play, sem abrir outro programa. Click, guia e bateria ficam como estão.</p>
          </div>
        </article>

        <div className="grid gap-9 lg:grid-cols-2 lg:gap-6">
          <article id="importar" className="flex scroll-mt-20 flex-col gap-3 lg:rounded-lg lg:border lg:border-line lg:bg-white lg:p-8">
            <h3 className={`${H3} lg:text-[25px]`}>Já tem as suas VS?</h3>
            <p className={TEXTO}>
              Importe a pasta ou o ZIP, confira as faixas, dê nome, BPM e tom. Você não precisa comprar nada além do programa.
            </p>
          </article>
          <article id="acervo" className="flex scroll-mt-20 flex-col gap-3 rounded-lg border border-line bg-white p-5 lg:p-8">
            <h3 className={`${H3} lg:text-[25px]`}>Tem o pacote da Trilha Viva?</h3>
            <p className={TEXTO}>As 2.000 VS aparecem sozinhas na Biblioteca do Palco, prontas para o setlist.</p>
            <PacoteAcao />
          </article>
        </div>
      </div>
    </section>
  )
}

export function Duvidas({ emBreve }) {
  return (
    <section aria-labelledby="h-faq-palco" className={`${SECAO} flex flex-wrap gap-x-20 gap-y-8 py-[clamp(64px,8cqi,112px)]`}>
      <div className="flex flex-[1_1_300px] flex-col gap-3">
        <h2 id="h-faq-palco" className={H2}>Dúvidas sobre o Palco</h2>
      </div>
      <div className="min-w-0 flex-[2_1_480px]">
        <ListaSanfona itens={duvidas(emBreve)} />
      </div>
    </section>
  )
}
