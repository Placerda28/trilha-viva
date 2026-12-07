'use client'

import Link from 'next/link'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { LogoMark } from '../Logo'
import Icone from './Icone'
import { Conta, ListaMenu, comPeriodo, contagem, textoContador } from './BarraLateral'

// Celular (< 768 px): barra de baixo com 4 atalhos e "Mais", e a gaveta com o
// menu inteiro (a mesma lista da barra lateral). O "Mais" e o ☰ do topo abrem
// a mesma gaveta, que é controlada pela Casca.

// Achados pelo ícone: o atalho de Pedidos usa `vendas` e mantém o endereço.
// Item que não existe no menu fica de fora.
const ATALHOS = ['painel', 'vendas', 'clientes', 'whatsapp']

function achaItem(menu, icone) {
  for (const g of menu) for (const i of g.itens) if (i.icone === icone) return i
  return null
}

const FOCO = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-inset'

export default function NavCelular({ menu, ativo, avisos, consulta = '', papel, email, aberta, aoMudar, onSair }) {
  const itens = ATALHOS.map((h) => achaItem(menu, h)).filter(Boolean)
  const fechar = () => aoMudar(false)
  // Contadores dos itens que não estão na barra de baixo ficam escondidos na
  // gaveta: um ponto vermelho no "Mais" avisa que há algo esperando lá dentro.
  const noAtalho = new Set(itens.map((i) => i.href))
  const escondidos = menu
    .flatMap((g) => g.itens)
    .filter((i) => !noAtalho.has(i.href) && contagem(i, avisos) > 0)

  return (
    <>
      <nav
        aria-label="Atalhos da gestão"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="grid h-16" style={{ gridTemplateColumns: `repeat(${itens.length + 1}, minmax(0, 1fr))` }}>
          {itens.map((i) => {
            const marcado = ativo === i.href
            const n = contagem(i, avisos)
            return (
              <li key={i.href} className="relative">
                <Link
                  href={comPeriodo(i.href, consulta)}
                  prefetch={false}
                  aria-current={marcado ? 'page' : undefined}
                  className={
                    'relative flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold transition-colors duration-150 ' +
                    FOCO +
                    ' ' +
                    (marcado
                      ? 'text-ink before:absolute before:inset-x-3 before:-top-px before:h-[2px] before:bg-signal'
                      : 'text-ink-muted')
                  }
                >
                  <span className="relative">
                    <Icone nome={i.icone} tamanho={22} />
                    {n > 0 && (
                      <span className="figs absolute -right-3 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-sm bg-signal px-1 text-[11px] font-bold leading-none text-white">
                        <span className="sr-only">{textoContador(i, n)}</span>
                        <span aria-hidden="true">{n}</span>
                      </span>
                    )}
                  </span>
                  {/* Rótulo curto na barra de baixo (cabe numa linha); o completo fica para leitor de tela. */}
                  {i.curto ? (
                    <>
                      <span aria-hidden="true">{i.curto}</span>
                      <span className="sr-only">{i.rotulo}</span>
                    </>
                  ) : (
                    i.rotulo
                  )}
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => aoMudar(true)}
              aria-haspopup="dialog"
              className={'flex h-full w-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold text-ink-muted ' + FOCO}
            >
              <span className="relative">
                <Icone nome="mais" tamanho={22} />
                {escondidos.length > 0 && (
                  <span aria-hidden="true" className="absolute -right-2 -top-1 h-2.5 w-2.5 rounded-sm bg-signal" />
                )}
              </span>
              Mais
              {escondidos.map((i) => (
                <span key={i.href} className="sr-only">
                  {textoContador(i, contagem(i, avisos))}
                </span>
              ))}
            </button>
          </li>
        </ul>
      </nav>

      <DialogPrimitive.Root open={aberta} onOpenChange={aoMudar}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/60 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-reduce:animate-none md:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[86vw] flex-col bg-white text-ink duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left motion-reduce:animate-none md:hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <DialogPrimitive.Title className="sr-only">Menu da gestão</DialogPrimitive.Title>
            <div className="flex h-14 shrink-0 items-center justify-between bg-ink pl-4 pr-2 text-white" data-tema="escuro">
              <div className="flex items-center gap-3">
                <LogoMark size={28} tone="light" />
                <div className="leading-tight">
                  <p className="text-[15px] font-bold tracking-[-0.01em]">Trilha Viva</p>
                  <p className="text-[12.5px] text-white/60">Gestão</p>
                </div>
              </div>
              <DialogPrimitive.Close
                aria-label="Fechar menu"
                className="grid h-11 w-11 place-items-center rounded text-white/80 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <Icone nome="x" tamanho={22} />
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
              <ListaMenu menu={menu} ativo={ativo} avisos={avisos} consulta={consulta} grande onEscolher={fechar} />
            </div>
            <Conta email={email} papel={papel} grande onSair={onSair} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  )
}
