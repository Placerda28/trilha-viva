import { Botao, Icone } from '@/components/ds'
import { PALCO_PRECO_MENSAL } from '@/lib/palco'
import { INCLUSO } from './dados'
import { AcaoPrecoPalco } from './AcoesPalco'

// Preço (`id="preco"`) e requisitos (campanha de 10/12/2026, docs/design-palco).
// No celular o preço ocupa a largura toda, em preto; no computador vira dois
// quadros lado a lado. O pacote aparece antes, no bloco #acervo das dores.
// Em breve, o botão vira "Entrar na lista de espera".
export default function Planos({ emBreve }) {
  return (
    <section
      id="preco"
      aria-labelledby="h-preco"
      className="mx-auto flex w-full max-w-[1280px] scroll-mt-20 flex-wrap items-stretch gap-6 pb-2 sm:px-[clamp(20px,4cqi,32px)] sm:pt-[clamp(64px,8cqi,88px)]"
    >
      <div data-tema="escuro" className="flex flex-[1_1_520px] flex-col bg-ink px-5 py-9 text-white sm:rounded-lg sm:p-10">
        <h2 id="h-preco" className="font-semi-condensed text-[clamp(31px,3.4cqi,40px)] font-bold leading-[1.04] tracking-[-0.028em]">
          Teste grátis antes de assinar.
        </h2>
        <p className="mt-4 flex items-baseline gap-2.5">
          <span className="font-semi-condensed text-[clamp(44px,4.6cqi,56px)] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
            {PALCO_PRECO_MENSAL}
          </span>
          <span className="text-[16px] text-dark-text-2">por mês</span>
        </p>
        <ul className="mt-5 flex flex-col gap-2.5 text-[16px] leading-[1.45] text-dark-text-2">
          {INCLUSO.map((i) => (
            <li key={i} className="flex items-start gap-3">
              <Icone nome="check" tamanho={18} traco={2} className="mt-0.5 flex-none text-red-text-dark" />
              {i}
            </li>
          ))}
        </ul>
        {emBreve ? (
          <Botao href="#lista-de-espera" variante="compra" tamanho="lg" className="mt-7 self-start">
            Entrar na lista de espera
          </Botao>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap gap-3">
              <AcaoPrecoPalco className="flex-[1_1_240px] sm:flex-none" />
              <Botao href="/palco/assinar" variante="noEscuro" tamanho="lg" className="flex-[1_1_160px] sm:flex-none">
                Assinar agora
              </Botao>
            </div>
            <p className="mt-4 text-[14px] leading-[1.5] text-dark-text-3">
              Cobrança no cartão, pelo Mercado Pago. O Palco funciona até o fim do período pago.
            </p>
          </>
        )}
      </div>

      <div className="mx-5 flex flex-[1_1_360px] flex-col gap-3 rounded-lg border border-line bg-white p-6 sm:mx-0 sm:p-10">
        <h3 className="font-semi-condensed text-[25px] font-bold leading-[1.15] tracking-[-0.02em]">Requisitos</h3>
        <p className="font-read text-[17px] leading-[1.65] text-text-2">
          Windows 10 ou 11, 64 bits. Interface de áudio opcional: com ela, clique e guia vão só para o fone. Internet só para ativar e baixar
          as VS; no culto, não precisa.
        </p>
        <p className="text-[15px] font-semibold">Android e iOS: em breve.</p>
      </div>
    </section>
  )
}
