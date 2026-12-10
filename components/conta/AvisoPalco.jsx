'use client'

import { useEffect, useRef, useState } from 'react'
import { Botao, Icone } from '@/components/ds'
import { rastrear } from '@/components/MetaPixel'
import { useAparelho } from '@/components/palco/PedirLink'
import { BotaoBaixarPalco } from '@/components/palco/RastreioPalco'
import { EVENTO_LEAD_LINK } from '@/lib/palco-meta'

// Aviso "O Palco chegou" na primeira tela da área do cliente (design em
// docs/design-aviso-palco/). Roda só no navegador: lê o "não mostrar" do
// localStorage e pergunta a /api/conta/palco se a pessoa já usa o Palco.
// Celular: sobe de baixo. Computador (lg): janela no centro.
const CHAVE = 'tv_aviso_palco'
const PAUSA = 30 * 86400 * 1000

function dispensadoRecente() {
  try {
    const quando = Number(localStorage.getItem(CHAVE))
    return quando > 0 && Date.now() - quando < PAUSA
  } catch {
    return false
  }
}

function dispensar() {
  try {
    localStorage.setItem(CHAVE, String(Date.now()))
  } catch {
    // Sem armazenamento o aviso volta na próxima visita; não há o que fazer.
  }
}

// `palcoAtivo` só na prévia /dev-acervo, que não tem login: pula a consulta.
export default function AvisoPalco({ temPacote, email, palcoAtivo }) {
  const janela = useRef(null)
  const [mostrar, setMostrar] = useState(false)
  const [entrou, setEntrou] = useState(false)
  const aparelho = useAparelho()
  const windows = aparelho === 'windows'

  useEffect(() => {
    if (dispensadoRecente()) return
    let vivo = true
    const resposta =
      palcoAtivo === undefined
        ? fetch('/api/conta/palco', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve({ ativo: palcoAtivo })
    resposta.then((r) => vivo && r?.ativo === false && setMostrar(true)).catch(() => {})
    return () => {
      vivo = false
    }
  }, [palcoAtivo])

  useEffect(() => {
    const d = janela.current
    if (!mostrar || !d) return
    d.showModal()
    const raiz = document.documentElement
    const antes = raiz.style.overflow
    raiz.style.overflow = 'hidden'
    const quadro = requestAnimationFrame(() => setEntrou(true))
    return () => {
      cancelAnimationFrame(quadro)
      raiz.style.overflow = antes
    }
  }, [mostrar])

  function fechar() {
    dispensar()
    janela.current?.close()
    setMostrar(false)
  }

  if (!mostrar) return null

  const linhaTeste = temPacote ? 'Para você, que tem o pacote: 7 dias grátis.' : 'Teste grátis de 3 dias. Depois, R$ 19,90 por mês.'

  return (
    <dialog
      ref={janela}
      aria-labelledby="aviso-palco-titulo"
      data-tema="escuro"
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      onClick={(e) => e.target === e.currentTarget && fechar()}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-ink/60 lg:flex lg:items-center lg:justify-center"
    >
      <div
        className={`absolute inset-x-0 bottom-0 flex max-h-[100dvh] flex-col gap-4 overflow-y-auto rounded-t-xl bg-ink px-5 pb-7 pt-5 text-white transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:relative lg:inset-auto lg:max-h-[calc(100dvh-48px)] lg:w-[960px] lg:max-w-[calc(100vw-48px)] lg:gap-0 lg:rounded-xl lg:p-0 ${
          entrou ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0 lg:translate-y-0'
        }`}
      >
        <button
          type="button"
          aria-label="Fechar aviso"
          onClick={fechar}
          className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-control text-dark-text-2 hover:text-white lg:right-2.5 lg:top-2.5 lg:bg-ink/70 lg:text-white"
        >
          <Icone nome="fechar" tamanho={22} traco={1.8} />
        </button>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/img/palco-aviso.webp"
          srcSet="/img/palco-aviso.webp 1920w, /img/palco-aviso@2x.webp 3840w"
          sizes="(min-width: 1024px) 960px, calc(100vw - 40px)"
          alt="Tela Ao Vivo do Palco com setlist, partes da música, mesa de canais e pad"
          width="1920"
          height="988"
          className="block aspect-[1920/988] w-full flex-none rounded-lg border border-dark-line object-cover lg:aspect-auto lg:h-[min(400px,40dvh)] lg:rounded-none lg:border-0 lg:border-b lg:object-top"
        />

        <div className="flex flex-col gap-2.5 lg:gap-3 lg:px-10 lg:pb-8 lg:pt-7">
          <span className="chip-sm self-start">Novo</span>
          <h2
            id="aviso-palco-titulo"
            className="font-display text-[30px] font-extrabold leading-[1.02] tracking-[-0.03em] [text-wrap:balance] lg:text-[36px]"
          >
            O Palco chegou. Já dá para baixar.
          </h2>
          <p className="font-read text-[16px] leading-[1.6] text-dark-text-2 lg:text-[17px] lg:leading-[1.65]">
            O programa da Trilha Viva para tocar VS no culto, sem a complicação de uma DAW. Suas 2.000 VS já aparecem lá dentro,
            prontas para o setlist.
          </p>
          <p className="flex items-baseline gap-2.5 text-[15px] font-bold">
            <span aria-hidden="true" className="h-[9px] w-[9px] flex-none bg-signal-lite" />
            {linhaTeste}
          </p>

          {windows ? (
            <BotoesWindows aoAgir={fechar} />
          ) : (
            <BotoesLink email={email} aoFechar={fechar} />
          )}
        </div>
      </div>
    </dialog>
  )
}

function BotoesWindows({ aoAgir }) {
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-3">
        <BotaoBaixarPalco
          instalador
          tamanho="lg"
          onClick={aoAgir}
          className="rounded-full shadow-glow transition-shadow hover:shadow-glow-strong"
        >
          Baixar o Palco
        </BotaoBaixarPalco>
        <Botao variante="noEscuro" tamanho="lg" onClick={aoAgir}>
          Agora não
        </Botao>
      </div>
      <p className="text-[13px] text-dark-text-3">Windows 10 e 11, 64 bits. Android e iOS em breve.</p>
    </>
  )
}

// Celular, tablet, Mac e Linux: o link vai para o e-mail da conta, sem digitar.
function BotoesLink({ email, aoFechar }) {
  const [estado, setEstado] = useState('pronto') // pronto | enviando | enviado
  const [erro, setErro] = useState('')
  const eventoId = useRef(null)

  async function mandar() {
    dispensar()
    setErro('')
    setEstado('enviando')
    eventoId.current ??= crypto.randomUUID()
    try {
      const res = await fetch('/api/palco/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conta: true, eventoId: eventoId.current }),
      })
      const dados = await res.json().catch(() => ({}))
      if (res.ok && dados.ok) {
        rastrear('Lead', EVENTO_LEAD_LINK, eventoId.current)
        return setEstado('enviado')
      }
      setErro(dados.erro || 'Não conseguimos enviar o link agora. Tente de novo em alguns minutos.')
    } catch {
      setErro('Sem conexão. Confira a internet e toque de novo.')
    }
    setEstado('pronto')
  }

  return (
    <>
      <div className="mt-2 flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:gap-3">
        {estado === 'enviado' ? (
          <p role="status" className="flex min-h-[52px] items-center gap-2 text-[15px] font-semibold">
            <Icone nome="check" tamanho={20} traco={2} className="flex-none text-signal-lite" />
            <span>
              Link enviado para <span className="break-all">{email}</span>
            </span>
          </p>
        ) : (
          <Botao variante="compra" tamanho="lg" bloco carregando={estado === 'enviando'} onClick={mandar} className="lg:w-auto">
            Mandar o link para o meu computador
          </Botao>
        )}
        <Botao variante="noEscuro" href="/palco" bloco onClick={dispensar} className="lg:w-auto">
          Ver como funciona
        </Botao>
        <Botao variante="noEscuro" onClick={aoFechar} className="hidden lg:inline-flex">
          Agora não
        </Botao>
      </div>
      {erro && (
        <p role="alert" className="flex items-start gap-1.5 text-[14px] font-medium leading-[1.45] text-red-text-dark">
          <Icone nome="alerta" tamanho={16} className="mt-[2px] shrink-0" />
          <span>{erro}</span>
        </p>
      )}
      <p className="text-[13px] leading-[1.45] text-dark-text-3">
        O link vai para o e-mail da sua conta. Palco para Windows 10 e 11. Android e iOS em breve.
      </p>
    </>
  )
}
