import TopoPalco from '@/components/palco/TopoPalco'
import { VisitaPalco } from '@/components/palco/RastreioPalco'
import Planos from '@/components/palco/Planos'
import { FimPedirLink } from '@/components/palco/AcoesPalco'
import { BarraPedirLink } from '@/components/palco/PedirLink'
import { Confianca, Dores, Duvidas } from '@/components/palco/SecoesPalco'
import { duvidas } from '@/components/palco/dados'
import { palcoEstado } from '@/lib/palco'
import { site } from '@/lib/site'
import { ldJson } from '@/lib/safe'

// Vitrine do Palco (MUDANÇAS §9, campanha de 10/12/2026). Página ESTÁTICA: o
// estado "em breve" ou "lançado" vem de lib/palco.js (lido no build) e o aparelho
// de quem olha só aparece nos componentes de cliente. Não lê cookie nem
// searchParams. O cabeçalho escuro é do layout (Header.jsx trata /palco*).
// Âncoras para os anúncios: #video #daw #clique #partes #tom #importar #acervo #preco.
const title = 'Palco, o programa da Trilha Viva para tocar VS no culto'
const description =
  'Sem a complicação de uma DAW: setlist, partes da música, tom e andamento numa tela só, com clique e guia só no fone da banda. Funciona sem internet.'

export const metadata = {
  title,
  description,
  alternates: { canonical: '/palco' },
  openGraph: { images: ['/palco/opengraph-image.png'], title, description, url: `${site.url}/palco` },
}

export default function PalcoPage() {
  const emBreve = palcoEstado() !== 'lancado'
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: duvidas(emBreve).map((d) => ({
      '@type': 'Question',
      name: d.titulo,
      acceptedAnswer: { '@type': 'Answer', text: d.conteudo },
    })),
  }
  return (
    <div data-rodape-colado className="bg-white [container-type:inline-size]">
      <VisitaPalco />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <TopoPalco emBreve={emBreve} />
      <Confianca />
      <Dores />
      <Planos emBreve={emBreve} />
      <Duvidas emBreve={emBreve} />
      {!emBreve && <FimPedirLink />}
      {!emBreve && <BarraPedirLink />}
    </div>
  )
}
