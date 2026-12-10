'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { site } from '@/lib/site'
import { ROTAS_COMPRA_PALCO, rotaCompraPalco } from '@/lib/palco-checkout.mjs'

// Pixel da Meta. O código-base oficial carrega o fbevents.js e registra o
// PageView. Como o Next troca de página sem recarregar, o PageView das páginas
// seguintes é disparado aqui, a cada mudança de endereço.
// O endereço da /sucesso traz a chave da compra (payment_id +
// external_reference); as páginas de senha trazem o token (?t=). Nelas o
// Pixel não carrega, para nada disso ir à Meta (auditoria de 07/11/2026, M1).
// A compra chega à Meta pelo servidor (webhook do Mercado Pago).
export const SEM_PIXEL = ['/sucesso', '/criar-senha', '/redefinir', '/primeiro-acesso', ...ROTAS_COMPRA_PALCO]

// ?r= é a chave do carrinho do lembrete (lê nome, e-mail e WhatsApp em
// /api/carrinho): sai do endereço antes de o Pixel carregar. O valor fica na
// aba (sessionStorage, CHAVE_CARRINHO) para o formulário da /assinar ler, não
// importa quem rode primeiro. Sem sessionStorage, o endereço fica como está.
export const CHAVE_CARRINHO = 'tv_carrinho_r'

function limparEndereco() {
  const url = new URL(window.location.href)
  const r = url.searchParams.get('r')
  if (!r) return
  try {
    window.sessionStorage.setItem(CHAVE_CARRINHO, r)
  } catch {
    return
  }
  url.searchParams.delete('r')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
}

// O carrinho do lembrete desta visita: do endereço ou, se o Pixel já tirou de
// lá, da aba.
export function carrinhoDaVisita(busca) {
  const r = busca.get('r')
  if (r) return r
  try {
    return window.sessionStorage.getItem(CHAVE_CARRINHO)
  } catch {
    return null
  }
}

export default function MetaPixel() {
  const id = site.metaPixelId
  const pathname = usePathname()
  const primeira = useRef(true)
  const [limpo, setLimpo] = useState(false)

  useEffect(() => {
    if (!rotaCompraPalco(window.location.pathname)) limparEndereco()
    setLimpo(true)
  }, [])

  const fora = SEM_PIXEL.includes(pathname) || !limpo

  useEffect(() => {
    if (!id || fora) return
    if (primeira.current) {
      primeira.current = false
      return // o PageView da primeira página já vai no código-base
    }
    window.fbq?.('track', 'PageView')
  }, [pathname, id, fora])

  if (!id || fora) return null

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');fbq('track','PageView');`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element -- pixel 1x1 da Meta para quem está sem JavaScript, não é foto */}
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          alt=""
          src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  )
}

// Dispara um evento do Pixel. O eventID é o que casa com o evento do servidor.
// O código-base carrega depois que a página fica interativa; se o evento vier
// antes disso, espera o fbq aparecer (até 5 s) em vez de se perder.
// personalizado: evento que não é padrão da Meta (vai por trackCustom).
export function rastrear(evento, dados, eventID, personalizado = false) {
  if (typeof window === 'undefined' || !site.metaPixelId) return
  const metodo = personalizado ? 'trackCustom' : 'track'
  let tentativas = 0
  const vai = () => {
    if (!window.fbq) {
      if (tentativas++ < 50) setTimeout(vai, 100)
      return
    }
    if (eventID) window.fbq(metodo, evento, dados || {}, { eventID })
    else window.fbq(metodo, evento, dados || {})
  }
  vai()
}

// Para páginas de servidor que querem disparar um evento ao abrir.
export function EventoAoAbrir({ evento, dados }) {
  useEffect(() => {
    rastrear(evento, dados)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evento])
  return null
}
