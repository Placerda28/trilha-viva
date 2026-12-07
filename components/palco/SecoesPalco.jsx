import { ListaSanfona } from '@/components/ds'
import { EXTRAS, PACOTE, QUEM, RECURSOS, REQUISITOS, duvidas } from './dados'

// Seções de texto da vitrine /palco (MUDANÇAS §9): recursos, para quem é,
// requisitos e dúvidas. Servidor, sem estado. A de planos fica em Planos.jsx.
const SECAO = 'mx-auto w-full max-w-[1280px] px-[clamp(20px,4cqi,32px)] pt-[clamp(64px,8cqi,112px)]'
const LADO_A_LADO = `${SECAO} flex flex-wrap gap-x-20 gap-y-8`
export const H2 = 'font-semi-condensed text-[clamp(32px,4.4cqi,52px)] font-[750] leading-[1.02] tracking-[-0.02em] [text-wrap:balance]'

export function Recursos() {
  return (
    <section aria-labelledby="h-faz" className={`${SECAO} flex flex-col gap-10`}>
      <div className="flex max-w-[760px] flex-col gap-3">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-text-3">O que o Palco faz</p>
        <h2 id="h-faz" className={H2}>Tudo o que o culto pede, numa tela só</h2>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,520px),1fr))] gap-x-10 gap-y-12">
        {RECURSOS.map((r) => (
          <figure key={r.t} className="m-0 flex flex-col gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.img} alt={r.alt} width="1176" height="882" loading="lazy" decoding="async" className="block aspect-[4/3] h-auto w-full border border-ink bg-ink" />
            <figcaption className="flex flex-col gap-1.5">
              <h3 className="font-semi-condensed text-[22px] font-bold leading-[1.15]">{r.t}</h3>
              <p className="max-w-[520px] text-[16px] leading-[1.6] text-text-2 [text-wrap:pretty]">{r.d}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-8 gap-y-6">
        {EXTRAS.map((e) => (
          <li key={e.t} className="flex flex-col gap-1.5 border-t border-ink pt-4">
            <strong className="text-[17px] font-[650]">{e.t}</strong>
            <span className="text-[15px] leading-[1.55] text-text-2">{e.d}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Faixa "Do pacote para o palco": a lista Minhas VS do site ao lado da
// Biblioteca do Palco, para mostrar que o pacote já aparece no programa.
export function Pacote() {
  return (
    <section aria-labelledby="h-pacote" className={`${SECAO} flex flex-col gap-10`}>
      <div className="flex max-w-[760px] flex-col gap-3">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-text-3">Do pacote para o palco</p>
        <h2 id="h-pacote" className={H2}>As VS do pacote já estão no Palco</h2>
        <p className="max-w-[600px] text-[17px] leading-[1.6] text-text-2 [text-wrap:pretty]">
          Entre no Palco com a mesma conta do site. As 2.000 VS do pacote aparecem na Biblioteca, prontas para tocar.
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,520px),1fr))] gap-x-10 gap-y-8">
        {PACOTE.map((p) => (
          <figure key={p.img} className="m-0 flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.img} alt={p.alt} width="1176" height="882" loading="lazy" decoding="async" className="block aspect-[4/3] h-auto w-full border border-ink bg-ink" />
            <figcaption className="text-[15px] font-[650]">{p.legenda}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

export function ParaQuemE() {
  return (
    <section aria-labelledby="h-quem" className={LADO_A_LADO}>
      <h2 id="h-quem" className={`${H2} flex-[1_1_300px]`}>Para quem é</h2>
      <ul className="flex min-w-0 flex-[2_1_480px] flex-col border-b border-line">
        {QUEM.map((q) => (
          <li key={q.t} className="border-t border-line py-4 text-[17px] leading-[1.55] text-text-2">
            <strong className="font-[650] text-ink">{q.t}</strong> {q.d}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Requisitos() {
  return (
    <section aria-labelledby="h-req" className={LADO_A_LADO}>
      <h2 id="h-req" className={`${H2} flex-[1_1_300px]`}>Requisitos</h2>
      <dl className="m-0 grid min-w-0 flex-[2_1_480px] grid-cols-[minmax(120px,max-content)_minmax(0,1fr)] border-t border-line text-[16px] leading-[1.5]">
        {REQUISITOS.map(([nome, texto]) => (
          <div key={nome} className="contents">
            <dt className="border-b border-line py-3.5 pr-6 font-[650]">{nome}</dt>
            <dd className="m-0 border-b border-line py-3.5 text-text-2">{texto}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function Duvidas({ emBreve }) {
  return (
    <section aria-labelledby="h-faq-palco" className={`${LADO_A_LADO} pb-[clamp(64px,8cqi,112px)]`}>
      <div className="flex flex-[1_1_300px] flex-col gap-3">
        <h2 id="h-faq-palco" className={H2}>Dúvidas sobre o Palco</h2>
      </div>
      <div className="min-w-0 flex-[2_1_480px]">
        <ListaSanfona itens={duvidas(emBreve)} />
      </div>
    </section>
  )
}
