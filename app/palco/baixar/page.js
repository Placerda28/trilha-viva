import Link from 'next/link'
import { Botao, Icone } from '@/components/ds'
import { H2 } from '@/components/palco/SecoesPalco'
import { site } from '@/lib/site'

// Download do Palco para Windows. O arquivo vem do Worker do Palco, que lê do B2
// (rota /baixar/windows, nome fixo: cada versão nova substitui a anterior).
// O instalador ainda não tem assinatura digital, por isso o passo 2 explica o
// aviso do Windows ("O Windows protegeu o computador").
const URL_INSTALADOR = 'https://palco.trilha-viva.workers.dev/baixar/windows?o=site' // ?o=site: a gestão conta de onde veio o download

export const metadata = {
  title: 'Baixar o Palco para Windows',
  description: 'Baixe o Palco, o programa da Trilha Viva para tocar VS no culto. Windows 10 e 11, 64 bits. iOS e Android em breve.',
  alternates: { canonical: '/palco/baixar' },
  openGraph: { title: 'Baixar o Palco para Windows', url: `${site.url}/palco/baixar` },
}

const PASSOS = [
  {
    t: 'Baixe o instalador',
    d: 'O arquivo Palco-Setup.exe tem cerca de 600 MB. Pode levar alguns minutos.',
  },
  {
    t: 'Abra o arquivo e, se o Windows avisar, clique em "Mais informações" e depois em "Executar assim mesmo"',
    d: 'O aviso "O Windows protegeu o computador" aparece com programas novos, que o Windows ainda não conhece. O Palco é seguro: é o programa oficial da Trilha Viva.',
  },
  {
    t: 'Entre e comece o teste grátis',
    d: (
      <>
        Quem tem o pacote entra com o mesmo e-mail da compra e testa 7 dias, com as 2.000 VS lá dentro. Quem ainda não
        é cliente testa 3 dias. Para assinar, use Assinar agora dentro do Palco ou{' '}
        <Link href="/palco/assinar" className="inline-block py-2 font-semibold text-ink underline underline-offset-[3px]">
          assine aqui no site
        </Link>
        .
      </>
    ),
  },
]

export default function BaixarPalco() {
  return (
    <div data-rodape-colado className="bg-white [container-type:inline-size]">
      <div data-tema="escuro" className="bg-ink text-white">
        <section
          aria-labelledby="h-baixar"
          className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-[clamp(20px,4cqi,32px)] pb-[clamp(40px,5cqi,64px)] pt-[clamp(40px,6cqi,88px)]"
        >
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-dark-text-2">Palco · versão 1.1.6</p>
          <h1 id="h-baixar" className="font-semi-condensed max-w-[760px] text-[clamp(36px,5cqi,64px)] font-extrabold leading-[1] tracking-[-0.02em] [text-wrap:balance]">
            Baixar o Palco para Windows
          </h1>
          <div className="flex max-w-[420px] flex-col gap-3">
            <Botao variante="compra" href={URL_INSTALADOR} tamanho="xl">
              <Icone nome="baixar" />
              Baixar para Windows
            </Botao>
            <p className="text-center text-[14px] text-dark-text-3">Windows 10 e 11, 64 bits · cerca de 600 MB</p>
            <p className="text-center text-[14px] text-dark-text-3">iOS e Android em breve</p>
            <p className="text-center text-[14px] leading-[1.45] text-dark-text-3 lg:hidden">
              Está no celular? Abra trilhaviva.org/palco/baixar no computador.
            </p>
          </div>
        </section>
      </div>

      <section
        aria-labelledby="h-passos"
        className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-[clamp(20px,4cqi,32px)] py-[clamp(64px,8cqi,112px)]"
      >
        <h2 id="h-passos" className={H2}>Como instalar</h2>
        <ol className="grid max-w-[900px] gap-8">
          {PASSOS.map((p, i) => (
            <li key={p.t} className="flex gap-5 border-t border-ink pt-5">
              <span className="font-semi-condensed text-[32px] font-extrabold leading-none tabular-nums">{i + 1}</span>
              <div className="flex flex-col gap-1.5">
                <strong className="text-[18px] font-[650] leading-[1.35]">{p.t}</strong>
                <span className="text-[16px] leading-[1.6] text-text-2 [text-wrap:pretty]">{p.d}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className="max-w-[900px] text-[16px] leading-[1.6] text-text-2">
          Precisa de ajuda? Chame o suporte no WhatsApp: (27) 99291-2872.
        </p>
      </section>
    </div>
  )
}
