import { EmBreve } from '@/components/ds'
import { PALCO_PRECO_MENSAL, textoLancamento } from '@/lib/palco'
import ListaEspera from './ListaEspera'
import { AcaoTopoPalco } from './AcoesPalco'
import VideoPalco from './VideoPalco'

// Topo escuro da vitrine /palco (campanha de 10/12/2026, docs/design-palco). O
// cabeçalho escuro é o do layout (Header.jsx, tema por rota). "Em breve" mostra a
// lista de espera; "lançado", o botão de baixar (Windows) ou o "Me mande o link".
// À direita (no celular, abaixo) fica o vídeo, carregado só no clique.
export default function TopoPalco({ emBreve }) {
  return (
    <div data-tema="escuro" className="bg-ink text-white">
      <section
        aria-labelledby="h-palco"
        className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-14 gap-y-10 px-[clamp(20px,4cqi,32px)] pb-[clamp(40px,5cqi,72px)] pt-[clamp(32px,5cqi,56px)]"
      >
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
          {emBreve && <EmBreve tema="escuro" />}
          <h1 id="h-palco" className="font-semi-condensed max-w-[760px] text-[clamp(40px,6cqi,72px)] font-extrabold leading-[0.98] tracking-[-0.025em] [text-wrap:balance]">
            O programa para tocar VS no culto.
          </h1>
          <p className="font-read max-w-[36rem] text-[clamp(18px,1.6cqi,19px)] leading-[1.65] text-dark-text-2 [text-wrap:pretty]">
            Sem a complicação de uma DAW. Feito para você, músico de igreja: setlist, partes da música, tom e andamento numa tela só, com clique e guia só no fone da banda.
          </p>
          {emBreve ? <ListaEspera lancamento={textoLancamento()} /> : <AcaoTopoPalco preco={PALCO_PRECO_MENSAL} />}
        </div>
        <VideoPalco />
      </section>
    </div>
  )
}
