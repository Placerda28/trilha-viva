'use client'

import { DropdownMenu } from 'radix-ui'
import { LogoMark } from '../Logo'
import Icone from './Icone'
import { Avatar, PAPEL, sairDaConta } from './BarraLateral'
import Busca, { BuscaCelular } from './Busca'
import PeriodoGlobal from './PeriodoGlobal'

// Barra do topo do computador (60 px) e a barra do celular (56 px): título e
// caminho, a Busca de pessoa (Busca.jsx), o período global (PeriodoGlobal.jsx,
// só nas telas que usam data) e o menu da conta.

const ITEM_MENU =
  'flex cursor-default select-none items-center gap-2 rounded-sm px-3 text-[14px] text-ink outline-none data-[highlighted]:bg-mist '
const CONTEUDO_MENU = 'z-[60] min-w-[200px] rounded-md border border-line bg-white p-1'

function MenuConta({ email, papel, onSair = sairDaConta }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Conta"
          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Avatar email={email} className="h-9 w-9 !bg-white/15 text-[13px]" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={CONTEUDO_MENU + ' w-[260px]'}>
          <div className="px-3 pb-2 pt-2">
            <p className="break-all text-[14px] font-semibold text-ink">{email}</p>
            <p className="text-[13px] text-ink-muted">{PAPEL[papel] || papel}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild>
            <a href="/acervo" className={ITEM_MENU + 'h-10'}>
              Ir para o acervo
            </a>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={onSair} className={ITEM_MENU + 'h-10'}>
            Sair
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default function BarraTopo({ grupo, titulo, email, papel, recolhida, onRecolher, onMenu, comPeriodo = true, comBusca = true, onSair }) {
  // Molde do dashboard do Bootstrap: barra escura na largura toda, com a marca
  // numa caixa da mesma largura da barra lateral (64 px recolhida, 248 px aberta).
  return (
    <header className="sticky top-0 z-30 bg-ink text-white" data-tema="escuro">
      {/* Celular: ☰, título, lupa. */}
      <div className="flex h-14 items-center justify-between px-2 md:hidden">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Abrir menu"
          className="grid h-11 w-11 place-items-center rounded text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Icone nome="menu" tamanho={22} />
        </button>
        <p className="truncate px-2 text-[16px] font-bold tracking-[-0.01em]">{titulo}</p>
        {comBusca ? <BuscaCelular /> : <span className="h-11 w-11" aria-hidden="true" />}
      </div>

      {/* Tablet e computador. */}
      <div className="hidden h-14 items-stretch md:flex">
        <a
          href="/gestao"
          className={
            'flex shrink-0 items-center gap-3 bg-black/25 px-3 shadow-[inset_-1px_0_0_rgba(0,0,0,0.25)] transition-[width] duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80 ' +
            (recolhida ? 'w-16 justify-center' : 'w-16 justify-center lg:w-[248px] lg:justify-start lg:px-4')
          }
        >
          <LogoMark size={26} tone="light" />
          <span className={'whitespace-nowrap text-[15px] font-bold tracking-[-0.01em] ' + (recolhida ? 'hidden' : 'hidden lg:inline')}>
            Trilha Viva <span className="font-normal text-white/60">· Gestão</span>
          </span>
        </a>

        <div className="flex min-w-0 flex-1 items-center gap-3 px-3 lg:px-4">
          <button
            type="button"
            onClick={onRecolher}
            aria-label={recolhida ? 'Abrir a barra lateral' : 'Recolher a barra lateral'}
            aria-pressed={recolhida}
            className="hidden h-9 w-9 shrink-0 place-items-center rounded text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 lg:grid"
          >
            <Icone nome="recolher" tamanho={18} />
          </button>

          <p className="flex shrink-0 items-center gap-1.5 text-[14px]">
            <span className="text-white/60">{grupo}</span>
            <Icone nome="direita" tamanho={14} className="text-white/40" />
            <span className="font-semibold">{titulo}</span>
          </p>

          {comBusca ? <Busca /> : <div className="flex-1" />}

          {comPeriodo && <PeriodoGlobal />}
          <MenuConta email={email} papel={papel} onSair={onSair} />
        </div>
      </div>
    </header>
  )
}
