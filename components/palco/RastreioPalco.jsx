'use client'

import { useEffect, useRef, useState } from 'react'
import { Botao, Icone } from '@/components/ds'
import { rastrear } from '@/components/MetaPixel'
import { eventoMetaPalco, linkInstaladorPalco } from '@/lib/palco-meta'

function enviar(acao, caminho, visita) {
  const { nome, dados } = eventoMetaPalco(acao, caminho)
  const id = crypto.randomUUID()
  fetch('/api/palco/evento', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ acao, caminho, id, visita }),
    keepalive: true,
  }).catch(() => {})
  rastrear(nome, dados, id)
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

export function BotaoBaixarPalco({ instalador = false }) {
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
      tamanho="xl"
      href={instalador ? linkInstaladorPalco(visita) : '/palco/baixar'}
      onClick={() => enviar('download', caminho, instalador ? visita : undefined)}
    >
      <Icone nome="baixar" />
      Baixar para Windows
    </Botao>
  )
}
