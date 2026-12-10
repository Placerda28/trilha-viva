import { getEnv } from '@/lib/d1'
import { clienteAtual } from '@/lib/sessao'
import { palcoAtivo } from '@/lib/palco-conta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SEM_CACHE = { 'Cache-Control': 'private, no-store' }

// O aviso do Palco na área do cliente pergunta aqui se a pessoa já usa o Palco.
// { ativo: null } quando não dá para saber: o aviso então não aparece.
export async function GET() {
  const cliente = await clienteAtual()
  if (!cliente || cliente.bloqueado) return Response.json({ ativo: null }, { status: 401, headers: SEM_CACHE })
  try {
    return Response.json({ ativo: await palcoAtivo(getEnv().PALCO_DB, cliente.email) }, { headers: SEM_CACHE })
  } catch (falha) {
    console.error('conta palco', falha?.message)
    return Response.json({ ativo: null }, { headers: SEM_CACHE })
  }
}
