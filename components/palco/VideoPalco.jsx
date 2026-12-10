'use client'

import { useState } from 'react'
import { Icone } from '@/components/ds'
import { IMAGEM_PALCO, VIDEO_ID } from './dados'

// Vídeo "Como usar o Palco" (#video). Só carrega o YouTube (versão sem cookies) no
// clique: até lá, a capa é o print real do Palco e a página não baixa nada de fora.
export default function VideoPalco() {
  const [tocando, setTocando] = useState(false)
  return (
    <div id="video" className="flex min-w-0 flex-[1_1_520px] scroll-mt-20 flex-col gap-3">
      <h2 className="font-semi-condensed text-[26px] font-bold leading-[1.08] tracking-[-0.028em] lg:sr-only">
        Veja o Palco tocando um culto inteiro
      </h2>
      <div className="relative aspect-video overflow-hidden rounded-lg border border-dark-frame bg-dark-surface">
        {tocando ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
            title="Como usar o Palco"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setTocando(true)}
            aria-label="Assistir ao vídeo Como usar o Palco"
            className="group absolute inset-0 flex items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={IMAGEM_PALCO}
              srcSet={`/img/palco-ao-vivo-960.webp 960w, ${IMAGEM_PALCO} 1908w`}
              sizes="(min-width: 1080px) 640px, calc(100vw - 40px)"
              alt=""
              width="1908"
              height="980"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-80" />
            <span className="relative flex size-16 items-center justify-center rounded-full bg-red text-white transition-colors duration-150 group-hover:bg-red-hover motion-reduce:transition-none lg:size-[76px]">
              <Icone nome="play" tamanho={26} />
            </span>
          </button>
        )}
      </div>
      <p className="text-[14px] leading-[1.4] text-dark-text-3">Como usar o Palco, do setlist ao último refrão.</p>
    </div>
  )
}
