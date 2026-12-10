'use client'

import { useId, useRef, useState, useSyncExternalStore } from 'react'
import { Botao, Icone } from '@/components/ds'
import { rastrear } from '@/components/MetaPixel'
import Turnstile, { useTurnstile } from '@/components/afiliados/Turnstile'
import { EVENTO_LEAD_LINK, aparelhoPalco } from '@/lib/palco-meta'

// "Me mande o link para o computador" (campanha de 10/12/2026, design em
// docs/design-palco/). O Palco só instala no Windows de computador: lá aparece o
// botão de baixar; no celular, tablet, Mac e Linux, este formulário. A página
// continua estática: o servidor e a hidratação mostram o formulário, e só depois
// a detecção troca pelo botão (ninguém vê um botão que não serve).
const nada = () => () => {}
export function useAparelho() {
  return useSyncExternalStore(
    nada,
    () => aparelhoPalco(navigator.userAgent, navigator.userAgentData, navigator.maxTouchPoints),
    () => 'celular'
  )
}

const TEMAS = {
  escuro: {
    texto2: 'text-dark-text-2',
    texto3: 'text-dark-text-3',
    forte: 'text-white',
    linha: 'border-dark-line',
    divisor: 'bg-dark-frame',
    campo: 'border-field-border bg-ink text-white placeholder:text-dark-text-3 hover:border-white',
    erro: 'text-red-text-dark',
    numero: 'text-signal-lite',
    link: 'text-signal-lite',
    voltar: 'noEscuro',
  },
  claro: {
    texto2: 'text-text-2',
    texto3: 'text-text-3',
    forte: 'text-ink',
    linha: 'border-line',
    divisor: 'bg-line',
    campo: 'border-field-border bg-white text-ink placeholder:text-text-4 hover:border-ink',
    erro: 'text-red-text',
    numero: 'text-red-text',
    link: 'text-red-text',
    voltar: 'contorno',
  },
}

const PASSOS = ['Abra o e-mail no computador.', 'Baixe e instale o Palco.', 'Entre com este e-mail e monte o setlist do domingo.']

// idCampo vira âncora (#email-topo, #email-fim): a barra fixa e o "Quero testar
// no computador" levam até o campo. `children` são as linhas de baixo do design.
export default function PedirLink({ tema = 'escuro', idCampo, titulo, texto, botao, children, className = '' }) {
  const id = useId()
  const t = TEMAS[tema]
  const anti = useTurnstile()
  const [antiAtivo, setAntiAtivo] = useState(false)
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState('')
  const [reenviado, setReenviado] = useState(false)
  const eventoId = useRef(null)
  const eventoEmail = useRef('')
  const titulo2 = useRef(null)

  async function pedir(endereco) {
    setErro('')
    if (!endereco) return setErro('Digite o seu e-mail para receber o link.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(endereco)) {
      return setErro('Esse e-mail parece incompleto. Confira se tem @ e o final, como nome@gmail.com.')
    }
    if (anti.falta) {
      setAntiAtivo(true)
      if (anti.falhou) {
        return setErro(
          'Não conseguimos confirmar que você não é robô. Recarregue a página e tente de novo, ou abra trilhaviva.org/palco no computador.',
        )
      }
      return setErro('Só um instante: estamos confirmando que você não é robô. Toque em enviar de novo.')
    }
    // A mesma event_id serve ao reenvio do mesmo e-mail: a Meta conta um Lead só.
    // Outro e-mail é outro Lead, com outra event_id.
    if (eventoEmail.current !== endereco) {
      eventoId.current = crypto.randomUUID()
      eventoEmail.current = endereco
    }
    setEnviando(true)
    try {
      const res = await fetch('/api/palco/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: endereco, eventoId: eventoId.current, turnstile: anti.usar() }),
      })
      const dados = await res.json().catch(() => ({}))
      if (res.ok && dados.ok) {
        if (!enviado) rastrear('Lead', EVENTO_LEAD_LINK, eventoId.current)
        setReenviado(Boolean(enviado))
        setEnviado(endereco)
        requestAnimationFrame(() => titulo2.current?.focus())
      } else {
        setErro(dados.erro || 'Não conseguimos enviar o link agora. Tente de novo em alguns minutos.')
      }
    } catch {
      setErro('Sem conexão. Confira a internet do celular e toque em enviar de novo.')
    }
    setEnviando(false)
  }

  const mensagemErro = erro && (
    <p id={`${id}-erro`} role="alert" className={`flex items-start gap-1.5 text-[14px] font-medium leading-[1.45] ${t.erro}`}>
      <Icone nome="alerta" tamanho={16} className="mt-[2px] shrink-0" />
      <span>{erro}</span>
    </p>
  )

  if (enviado) {
    return (
      <div id={idCampo} role="status" className={`flex scroll-mt-24 flex-col gap-4 ${className}`}>
        <h2 ref={titulo2} tabIndex={-1} className="font-display text-[clamp(28px,3.4cqi,36px)] font-extrabold leading-none tracking-[-0.035em] outline-none [text-wrap:balance]">
          Link enviado. Agora é no computador.
        </h2>
        <p className={`font-read text-[17px] leading-[1.6] ${t.texto2}`}>
          Mandamos para <strong className={`break-all font-sans font-semibold ${t.forte}`}>{enviado}</strong> o link para baixar o
          Palco. Abra o e-mail no computador com Windows e comece o teste grátis.
        </p>
        <ol className={`m-0 flex list-none flex-col gap-3.5 border-t p-0 pt-[18px] ${t.linha}`}>
          {PASSOS.map((p, i) => (
            <li key={p} className="flex gap-3.5 text-[15px] leading-[1.45]">
              <span className={`w-6 flex-none font-extrabold tabular-nums ${t.numero}`}>{i + 1}</span>
              {p}
            </li>
          ))}
        </ol>
        <p className={`text-[14px] leading-[1.5] ${t.texto3}`}>
          {reenviado ? 'Reenviamos o link. ' : ''}Não chegou em 5 minutos? Veja a caixa de spam ou{' '}
          <button
            type="button"
            onClick={() => pedir(enviado)}
            disabled={enviando}
            className={`inline-flex min-h-11 items-center font-semibold underline underline-offset-4 ${t.link}`}
          >
            reenvie o link
          </button>
          .
        </p>
        {mensagemErro}
        <Botao href="#video" variante={t.voltar} tamanho="lg" bloco>
          Continuar vendo o Palco
        </Botao>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        pedir(email.trim())
      }}
      onFocus={() => setAntiAtivo(true)}
      noValidate
      className={`flex flex-col ${className}`}
    >
      {titulo}
      {texto}
      <label htmlFor={idCampo} className="mb-2 text-[14px] font-bold">
        Seu e-mail
      </label>
      <input
        id={idCampo}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="nome@email.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={`box-border h-[50px] w-full scroll-mt-28 rounded-md border px-3.5 text-[16px] transition-colors motion-reduce:transition-none ${t.campo}`}
      />
      {erro && <div className="mt-2.5">{mensagemErro}</div>}
      {antiAtivo && <Turnstile {...anti.props} />}
      <Botao type="submit" variante="compra" tamanho="lg" bloco carregando={enviando} className="mt-3">
        {botao}
      </Botao>
      {children}
    </form>
  )
}

// Barra fixa de baixo, só no celular e só para quem não instala ali.
export function BarraPedirLink() {
  if (useAparelho() === 'windows') return null
  return (
    <div
      data-tema="escuro"
      className="sticky bottom-0 z-40 flex items-center gap-3 border-t border-dark-line bg-ink px-5 py-3 text-white lg:hidden"
    >
      <p className="m-0 flex-1 text-[13px] leading-[1.35] text-dark-text-2">
        Palco para Windows, com teste grátis. Android e iOS em breve.
      </p>
      <Botao
        href="#email-topo"
        variante="compra"
        tamanho="sm"
        className="flex-none"
        onClick={() => document.getElementById('email-topo')?.focus({ preventScroll: true })}
      >
        Mandar link
      </Botao>
    </div>
  )
}
