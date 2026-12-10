'use client'

import { useEffect, useRef, useState } from 'react'
import { Botao, Icone } from '@/components/ds'
import { rastrear } from '@/components/MetaPixel'
import { eventoMetaPalco, linkInstaladorPalco } from '@/lib/palco-meta'

function enviar(acao, caminho, visita) {
  const { nome, dados, personalizado } = eventoMetaPalco(acao, caminho)
  const id = crypto.randomUUID()
  fetch('/api/palco/evento', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ acao, caminho, id, visita }),
    keepalive: true,
  }).catch(() => {})
  rastrear(nome, dados, id, personalizado)
}

// /palco/baixar?pid=... aberto pelo e-mail do "Me mande o link". O servidor marca
// baixou_em; o Pixel só dispara quando foi a primeira abertura (o servidor diz).
export function LinkDoEmail() {
  const enviada = useRef(false)
  useEffect(() => {
    if (enviada.current) return
    enviada.current = true
    const url = new URL(window.location.href)
    const pid = url.searchParams.get('pid')
    if (!pid) return
    // O pid sai do endereço antes de o Pixel carregar (este efeito roda antes do
    // MetaPixel do layout): o PageView não leva à Meta o id ligado ao e-mail.
    url.searchParams.delete('pid')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    if (!/^[0-9a-f]{24}$/.test(pid)) return
    const { nome, dados, personalizado } = eventoMetaPalco('link', '/palco/baixar')
    const id = crypto.randomUUID()
    fetch('/api/palco/evento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'link', caminho: '/palco/baixar', id, pid }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => r?.novo && rastrear(nome, dados, id, personalizado))
      .catch(() => {})
  }, [])
  return null
}

export function VisitaPalco() {
  const enviada = useRef(false)
  useEffect(() => {
    if (enviada.current) return
    enviada.current = true
    enviar('visita', '/palco')
  }, [])
  return null
}

export function BotaoBaixarPalco({ instalador = false, children = 'Baixar para Windows', tamanho = 'xl', className, onClick }) {
  const [visita, setVisita] = useState(null)
  useEffect(() => {
    if (!instalador) return
    // O identificador fica na aba e só viaja no link do instalador.
    const chave = 'tv_visita_palco'
    const novo = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('')
    try {
      const salvo = sessionStorage.getItem(chave)
      if (/^[0-9a-f]{24}$/.test(salvo ?? '')) {
        setVisita(salvo)
        return
      }
      sessionStorage.setItem(chave, novo)
    } catch {
      // O link ainda recebe um identificador se o armazenamento estiver bloqueado.
    }
    setVisita(novo)
  }, [instalador])

  const caminho = instalador ? '/palco/baixar' : '/palco'
  return (
    <Botao
      variante="compra"
      tamanho={tamanho}
      className={className}
      href={instalador ? linkInstaladorPalco(visita) : '/palco/baixar'}
      onClick={() => {
        enviar('download', caminho, instalador ? visita : undefined)
        onClick?.()
      }}
    >
      <Icone nome="baixar" />
      {children}
    </Botao>
  )
}
