'use client'

import Script from 'next/script'
import { useEffect, useId, useRef, useState } from 'react'
import { Aviso, Botao, Campo, Icone, classesDoBotao } from '@/components/ds'
import { rastrear } from '@/components/MetaPixel'
import { priceBRL, site } from '@/lib/site'
import { celularValido, digitosCelular, mascaraCelular } from '@/lib/checkout-campos'
import { COOKIE_ORIGEM, lerCookie, lerCookieOrigem, origemDoEndereco } from '@/lib/rastreio'

// A UTM do próprio endereço; sem ela, a última visita guardada no cookie (Origem.jsx).
function origemDaVisita() {
  return (
    origemDoEndereco(window.location.search)?.origem ||
    lerCookieOrigem(lerCookie(document.cookie, COOKIE_ORIGEM))?.ultimo ||
    {}
  )
}

// Formulário da VS grátis: nome, e-mail e WhatsApp (os três obrigatórios, decisão
// do Paulo em 21/10) e o consentimento. O servidor (/api/vs-gratis) confere tudo
// de novo, grava o lead e devolve o link do download, que aparece na hora.
// Anti-robô: Cloudflare Turnstile. Sem a chave pública no build, só o next dev
// usa a chave de teste oficial (sempre passa); em produção o servidor recusa.
// Redesenho do funil (29/11, Claude Design "VS grátis — redesenho"): o topo
// mostra a mesma música do Reel (capa + título); depois do cadastro a tela vira
// a de sucesso, com avisos (e-mail, WhatsApp) e um cartão discreto do pacote.
// Campos, validações, API e Turnstile são os de antes. O conteúdo de baixo
// (ficha e dúvidas) chega como `children` e só aparece antes do cadastro.
const CHAVE_TESTE = '1x00000000000000000000AA'
const CHAVE =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || (process.env.NODE_ENV === 'production' ? '' : CHAVE_TESTE)

const H1 = 'font-semi-condensed m-0 font-extrabold leading-[1.02] tracking-[-0.025em]'
const LI = 'flex items-start gap-3 border-b border-line py-3.5 text-[15px] leading-[1.5] text-text-2 sm:text-[16px]'

function Capa({ capa, titulo, className }) {
  if (!capa) return null
  // eslint-disable-next-line @next/next/no-img-element -- img simples: sem custo de CPU no Worker
  return <img src={capa} alt={`Capa: ${titulo}`} width={284} height={284} className={`block shrink-0 rounded-[4px] object-cover ${className}`} />
}

function IconeSvg({ children, tamanho = 22, largura = 1.5 }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={largura}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0 text-ink">
      {children}
    </svg>
  )
}

function Check() {
  return <IconeSvg tamanho={20} largura={2}><path d="M20 6 9 17l-5-5" /></IconeSvg>
}

// Tela depois do cadastro (Tela 2 do design).
function Sucesso({ pronto, capa, musica, linha }) {
  return (
    <div role="status" className="flex flex-col gap-9 nav:gap-12">
      <section className="flex max-w-[760px] flex-col gap-5">
        <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-ink text-white nav:h-12 nav:w-12">
          <Icone nome="check" tamanho={24} />
        </span>
        <h1 className={`${H1} text-[32px] nav:text-[52px]`}>Pronto, {pronto.nome}. Sua VS está liberada.</h1>
        <div className="flex flex-col gap-5 nav:flex-row-reverse nav:items-center nav:justify-end">
          <div className="flex min-w-0 items-center gap-3 rounded-[4px] border border-line p-3 nav:border-0 nav:p-0">
            <Capa capa={capa} titulo={musica} className="h-12 w-12" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <strong className="text-[15px] font-[650] leading-[1.25]">{musica}</strong>
              <span className="text-[13px] text-text-3">{linha}</span>
            </div>
          </div>
          {/* <a> simples, não <Link>: o endereço é uma rota que redireciona para o arquivo e conta o download. */}
          <a href={pronto.link} className={classesDoBotao({ tamanho: 'xl', className: 'gap-2.5' })}>
            <Icone nome="baixar" tamanho={20} />
            Baixar a VS agora
          </a>
        </div>
        <ul className="m-0 list-none border-t border-line p-0">
          <li className={LI}>
            <IconeSvg><rect x="3" y="4" width="18" height="12" rx="1" /><path d="M2 20h20" /></IconeSvg>
            <span>
              <strong className="font-[650] text-ink">Vai usar no computador ou no tablet?</strong> O link também está no seu
              e-mail (<span className="break-all font-semibold text-ink">{pronto.email}</span>), vale 7 dias e baixa até 3
              vezes. Não chegou? Olhe o spam e a aba de promoções.
            </span>
          </li>
          <li className={LI}>
            <IconeSvg><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></IconeSvg>
            <span>Também te mandamos uma mensagem no WhatsApp.</span>
          </li>
        </ul>
        <a href="/como-usar" className="inline-flex min-h-11 items-center gap-1.5 self-start text-[16px] font-semibold underline underline-offset-4">
          Ver como usar a VS
        </a>
      </section>

      {/* Cartão discreto do pacote: botão em contorno, o principal da tela continua sendo "Baixar". */}
      <aside aria-labelledby="pacote-titulo"
        className="grid gap-4 rounded-[4px] border border-ink p-5 nav:grid-cols-[minmax(0,1fr)_220px] nav:items-end nav:gap-8 nav:p-8">
        <div className="flex flex-col gap-4">
          <span className="flex items-center gap-2 text-[12px] font-bold tracking-[0.08em] text-text-2">
            <span aria-hidden="true" className="h-2 w-2 bg-red" />PACOTE COMPLETO
          </span>
          <h2 id="pacote-titulo" className={`${H1} text-[26px] nav:text-[34px]`}>Gostou? Essa é 1 de 2.000 VS gospel.</h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[15px] leading-[1.4] text-text-2 nav:text-[16px]">
            <li className="flex items-start gap-2.5"><Check /><span><strong className="font-[650] text-ink">Acesso vitalício,</strong> sem mensalidade.</span></li>
            <li className="flex items-start gap-2.5"><Check /><span><strong className="font-[650] text-ink">Todas como esta:</strong> clique, guia e canais separados.</span></li>
            <li className="flex items-start gap-2.5"><Check /><span><strong className="font-[650] text-ink">Garantia de 7 dias.</strong> Não gostou, devolvemos.</span></li>
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5 nav:flex-col nav:items-start nav:gap-3">
            <span className="font-semi-condensed text-[38px] font-extrabold leading-none tracking-[-0.02em] nav:text-[44px]">
              {priceBRL(site.price)}
            </span>
            <span className="text-[14px] font-semibold text-text-2">pagamento único</span>
          </div>
          <a href="/assinar" data-cta-compra="" className={classesDoBotao({ variante: 'contorno', tamanho: 'lg', bloco: true, className: 'gap-2' })}>
            Ver o pacote
          </a>
          <span className="text-center text-[13px] text-text-3 nav:text-left">Pix ou cartão, pelo Mercado Pago</span>
        </div>
      </aside>
    </div>
  )
}

export default function VsGratisForm({ capa, musica, linha, children }) {

  const id = useId()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [telefone, setTelefone] = useState('')
  const [aceite, setAceite] = useState(false)
  const [token, setToken] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(null) // { nome, link, email }
  const caixa = useRef(null)
  const widget = useRef(null)

  function desenharTurnstile() {
    if (!CHAVE || !window.turnstile || !caixa.current || widget.current !== null) return
    widget.current = window.turnstile.render(caixa.current, {
      sitekey: CHAVE,
      appearance: 'interaction-only',
      callback: setToken,
      'expired-callback': () => setToken(''),
    })
  }
  // Se o script já estava carregado (navegação interna), desenha na montagem.
  useEffect(desenharTurnstile, [])

  // Quem volta de /vs-gratis/baixar com o link vencido ou usado 3 vezes.
  const [aviso, setAviso] = useState('')
  useEffect(() => {
    const motivo = new URLSearchParams(window.location.search).get('link')
    if (motivo === 'vencido') setAviso('Esse link venceu (ele vale por 7 dias). Preencha de novo para receber um link novo.')
    if (motivo === 'esgotado') setAviso('Esse link já foi usado 3 vezes. Preencha de novo para receber um link novo.')
  }, [])

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    const celular = digitosCelular(telefone)
    if (!nome.trim()) return setErro('Informe seu nome.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro('Confira o e-mail.')
    if (!celularValido(celular)) return setErro('Informe o WhatsApp com DDD.')
    if (!aceite) return setErro('Marque a caixa de consentimento para receber a VS.')
    if (CHAVE && !token) {
      return setErro('Falta a verificação anti-robô: se apareceu a caixa "Confirme que é humano", marque e envie de novo.')
    }
    setEnviando(true)
    // Mesmo id no Pixel e no evento do servidor: a Meta junta os dois e conta um Lead só.
    const eventoId = crypto.randomUUID()
    try {
      const origem = origemDaVisita()
      const res = await fetch('/api/vs-gratis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim(),
          whatsapp: celular,
          consentimento: true,
          turnstile: token,
          utm_source: origem.source || '',
          utm_medium: origem.medium || '',
          utm_campaign: origem.campaign || '',
          pagina_entrada: document.referrer ? new URL(document.referrer).pathname : '',
          evento_id: eventoId,
        }),
      })
      const dados = await res.json().catch(() => ({}))
      if (!res.ok || !dados.ok) {
        setErro(dados.erro || 'Não foi possível liberar agora. Tente de novo em instantes.')
        window.turnstile?.reset(widget.current)
        setToken('')
      } else {
        if (dados.pixel) rastrear('Lead', { content_name: 'vs-gratis' }, eventoId)
        setPronto({ nome: dados.nome || nome.trim(), link: dados.link, email: email.trim() })
        window.scrollTo({ top: 0 })
      }
    } catch {
      setErro('Falha de conexão. Confira a internet e tente de novo.')
    }
    setEnviando(false)
  }

  if (pronto) return <Sucesso pronto={pronto} capa={capa} musica={musica} linha={linha} />

  const formulario = (
    <form onSubmit={enviar} noValidate
      className="flex flex-col gap-3 nav:sticky nav:gap-4 nav:top-6 nav:border nav:border-ink nav:p-7">
      {aviso && <Aviso variante="info">{aviso}</Aviso>}
      {CHAVE && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={desenharTurnstile} />
      )}
      <Campo rotulo="Seu nome" name="name" autoComplete="name" autoCapitalize="words" required maxLength={80}
        value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo rotulo="E-mail" name="email" tipo="email" inputMode="email" autoComplete="email"
        autoCapitalize="off" spellCheck={false} required placeholder="voce@email.com"
        value={email} onChange={(e) => setEmail(e.target.value)} />
      <Campo rotulo="WhatsApp" name="tel" tipo="tel" inputMode="tel" autoComplete="tel" required
        placeholder="(27) 99999-8888"
        value={telefone} onChange={(e) => setTelefone(mascaraCelular(e.target.value))} />
      <label htmlFor={`${id}-aceite`} className="flex min-h-11 cursor-pointer items-start gap-3 text-[14px] leading-[1.5] text-text-3">
        <input id={`${id}-aceite`} type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)}
          className="mt-0.5 h-[22px] w-[22px] shrink-0 accent-ink" />
        <span>
          Quero receber a VS e conteúdos da Trilha Viva por e-mail e WhatsApp. Posso cancelar quando quiser. Veja a{' '}
          <a href="/privacidade" className="font-semibold text-ink underline underline-offset-[3px]">
            política de privacidade
          </a>
          .
        </span>
      </label>
      <div ref={caixa} />
      {erro && <Aviso variante="erro">{erro}</Aviso>}
      <Botao type="submit" tamanho="lg" bloco carregando={enviando}>
        <span className="inline-flex items-center gap-2">Quero a VS grátis <Icone nome="baixar" tamanho={18} /></span>
      </Botao>
    </form>
  )

  // Tela 1 do design: no celular, capa ao lado do título e o formulário logo
  // abaixo (o botão aparece sem rolar numa tela de 375x667); no computador,
  // texto à esquerda e formulário com moldura à direita.
  return (
    <>
      <section className="grid items-start gap-5 nav:grid-cols-[minmax(0,1fr)_440px] nav:gap-[72px]">
        <div className="flex flex-col gap-4 nav:gap-7 nav:pt-2">
          <div className="flex flex-col gap-2.5 nav:gap-3.5">
            <div className="flex items-start gap-3.5 nav:flex-col nav:gap-7">
              <Capa capa={capa} titulo={musica} className="h-[76px] w-[76px] nav:h-[168px] nav:w-[168px]" />
              <h1 className={`${H1} text-[25px] nav:text-[56px] nav:leading-none`}>Sua VS grátis: A Alegria + O Exército de Deus</h1>
            </div>
            <p className="m-0 text-[14px] font-semibold tracking-[0.01em] text-text-2 nav:text-[17px]">{linha}</p>
          </div>
          <p className="m-0 text-[16px] leading-[1.4] text-text-2 nav:text-[19px] nav:leading-[1.5]">
            Download na hora + cópia no seu e-mail.
          </p>
          <ul className="m-0 hidden max-w-[520px] list-none border-b border-line p-0 nav:block">
            <li className="border-t border-line py-3.5 text-[16px] leading-[1.5]"><strong className="font-[650]">Uma multitrack completa,</strong> com os mesmos canais do pacote.</li>
            <li className="border-t border-line py-3.5 text-[16px] leading-[1.5]"><strong className="font-[650]">Clique e guia separados,</strong> para testar o fone da equipe.</li>
          </ul>
        </div>
        {formulario}
      </section>
      {children}
    </>
  )
}
