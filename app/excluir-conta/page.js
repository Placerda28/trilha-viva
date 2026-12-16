import Link from 'next/link'
import Pagina from '@/components/catalogo/Pagina'
import CabecaPagina from '@/components/catalogo/CabecaPagina'
import TextoLegal from '@/components/catalogo/TextoLegal'
import { OG_IMAGEM, site } from '@/lib/site'

const title = 'Excluir conta'
const description = 'Como excluir sua conta da Trilha Viva e do app Palco, e o que acontece com seus dados.'

export const metadata = {
  title,
  description,
  alternates: { canonical: '/excluir-conta' },
  openGraph: { images: OG_IMAGEM, title, description, url: `${site.url}/excluir-conta` },
}

// Página pedida pela Google Play: o link para excluir a conta fora do app.
// Data da última mudança no texto: ao mexer em qualquer seção, atualize aqui.
const ATUALIZADO = '16/12/2026'

const secoes = [
  {
    id: 'app',
    titulo: 'Pelo app Palco',
    corpo: (
      <>
        <p>É o jeito mais rápido. A conta é apagada na hora.</p>
        <ol>
          <li>Abra o Palco e entre na sua conta.</li>
          <li>Abra o menu e toque em <strong>Conta</strong>.</li>
          <li>Toque em <strong>Excluir conta</strong>.</li>
          <li>Confirme com a sua senha.</li>
        </ol>
      </>
    ),
  },
  {
    id: 'email',
    titulo: 'Pelo e-mail',
    corpo: (
      <p>
        Sem o app? Envie um e-mail para <a href={`mailto:${site.email}`}>{site.email}</a> com o
        assunto &quot;Excluir minha conta&quot;, a partir do e-mail da conta. Apagamos em até 15 dias
        e confirmamos por e-mail.
      </p>
    ),
  },
  {
    id: 'antes',
    titulo: 'Antes de excluir',
    corpo: (
      <p>
        Se você tem uma assinatura ativa, cancele antes em{' '}
        <Link href="/minha-conta/assinatura">Minha conta › Assinatura</Link>. A exclusão não cancela
        cobranças sozinha, e por isso o app só deixa excluir depois do cancelamento.
      </p>
    ),
  },
  {
    id: 'apagado',
    titulo: 'O que é apagado',
    corpo: (
      <ul>
        <li>Seu login: e-mail e senha.</li>
        <li>Nome e WhatsApp do cadastro.</li>
        <li>Aparelhos registrados, licenças e testes grátis.</li>
        <li>Histórico de uso do app ligado à sua conta.</li>
      </ul>
    ),
  },
  {
    id: 'guardado',
    titulo: 'O que fica guardado',
    corpo: (
      <>
        <ul>
          <li>Registros de pagamentos que a lei obriga a guardar (dados fiscais), só pelo prazo legal.</li>
          <li>
            As VS e setlists baixadas ficam no seu aparelho até você desinstalar o Palco, mas não
            tocam sem a conta.
          </li>
        </ul>
        <p>
          Mais detalhes na <Link href="/privacidade">Política de privacidade</Link>.
        </p>
      </>
    ),
  },
]

export default function ExcluirContaPage() {
  return (
    <Pagina largura={1080} espaco="clamp(28px,4cqi,44px)">
      <CabecaPagina
        migalhas={[{ href: '/', label: 'Início' }, { label: 'Excluir conta' }]}
        titulo="Excluir sua conta"
        intro="Como apagar sua conta da Trilha Viva e do app Palco, e o que acontece com seus dados."
        grande
      />
      <TextoLegal secoes={secoes} atualizado={ATUALIZADO} />
    </Pagina>
  )
}
