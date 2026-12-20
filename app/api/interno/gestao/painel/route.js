import { NextResponse } from 'next/server'
import { getDB } from '@/lib/d1'
import { periodoAnterior, validarPeriodo } from '@/lib/gestao/datas'
import { consultarPainel } from '@/lib/gestao/painel'
import { somarPalcoAoPainel, vendasPalco } from '@/lib/gestao/geral'
import { palcoDB } from '@/lib/gestao/palco-rota'
import { cabecalhosPrivados, naoEncontrado, soAdmin } from '@/lib/gestao/permissao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function erro(mensagem, status = 400) {
  return NextResponse.json({ ok: false, erro: mensagem }, { status, headers: cabecalhosPrivados })
}

const get = async (req, admin) => {
  const url = new URL(req.url)
  const periodo = validarPeriodo(url.searchParams.get('de'), url.searchParams.get('ate'))
  if (!periodo.ok) return erro(periodo.erro)
  const agrupar = url.searchParams.get('agrupar') || 'dia'
  if (!['dia', 'semana', 'mes'].includes(agrupar)) return erro('O agrupamento deve ser dia, semana ou mês.')

  const db = getDB()
  if (!db) return erro('Banco indisponível no momento.', 503)
  const painel = await consultarPainel(db, periodo, agrupar)
  // escopo=acervo: só o pacote (Acervo › Visão do Acervo). Padrão: geral, Acervo + Palco.
  // Valores do Palco só para o master (regra de 07/12/2026): o membro vê só o Acervo do site.
  if (admin?.papel !== 'master') {
    return NextResponse.json({ ok: true, ...painel }, { headers: cabecalhosPrivados })
  }
  try {
    // escopo=acervo: o pacote (site + comprado no app). Padrão: geral, Acervo + Palco inteiro.
    const escopo = url.searchParams.get('escopo') === 'acervo' ? 'acervo' : 'geral'
    const palco = await vendasPalco(palcoDB(), periodo, periodoAnterior(periodo.de, periodo.ate), new Date(), { soAcervo: escopo === 'acervo' })
    return NextResponse.json({ ok: true, ...somarPalcoAoPainel(painel, palco, escopo) }, { headers: cabecalhosPrivados })
  } catch {
    // Banco do Palco fora: mostra o Acervo e avisa que o Palco ficou de fora.
    return NextResponse.json({ ok: true, ...painel, palco_indisponivel: true }, { headers: cabecalhosPrivados })
  }
}

export const GET = soAdmin(get)
export const HEAD = naoEncontrado
export const OPTIONS = naoEncontrado
export const POST = naoEncontrado
export const PUT = naoEncontrado
export const PATCH = naoEncontrado
export const DELETE = naoEncontrado
