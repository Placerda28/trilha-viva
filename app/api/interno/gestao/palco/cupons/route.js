import { getDB } from '@/lib/d1'
import { FalhaPalco } from '@/lib/gestao/palco'
import { montarCupom } from '@/lib/gestao/palco-liberacoes'
import { apiPalco, jsonPalco, rotaPalco } from '@/lib/gestao/palco-rota'
import { MSG_SO_MASTER } from '@/lib/gestao/permissao'
import { gravarRegistro } from '@/lib/gestao/registro'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Cupons das assinaturas do Palco. Ficam no D1 do Palco; quem valida e aplica é o Worker do Palco.
// Só o master: cupom mexe em preço.
export const GET = rotaPalco(async (req, admin) => {
  if (admin.papel !== 'master') throw new FalhaPalco(MSG_SO_MASTER, 403)
  const { cupons } = await apiPalco()('/v1/admin/cupons')
  return jsonPalco({ ok: true, cupons })
})

export const POST = rotaPalco(async (req, admin) => {
  if (admin.papel !== 'master') throw new FalhaPalco(MSG_SO_MASTER, 403)
  const corpo = await req.json().catch(() => null)

  if (corpo?.acao === 'desativar') {
    const id = Number(corpo.id)
    if (!Number.isSafeInteger(id) || id < 1) throw new FalhaPalco('Cupom inválido.', 400)
    const { cupom } = await apiPalco()(`/v1/admin/cupons/${id}/desativar`, {})
    await gravarRegistro(getDB(), { quem: admin.cliente.email, acao: 'palco_cupom_desativado', alvo: cupom?.codigo || String(id) })
    return jsonPalco({ ok: true, cupom })
  }

  const m = montarCupom(corpo)
  if (!m.ok) return jsonPalco({ ok: false, campo: m.campo, erro: m.erro }, 400)
  const { cupom } = await apiPalco()('/v1/admin/cupons', { ...m.dados, criado_por: admin.cliente.email })
  await gravarRegistro(getDB(), { quem: admin.cliente.email, acao: 'palco_cupom_criado', alvo: cupom?.codigo, detalhe: m.dados })
  return jsonPalco({ ok: true, cupom })
})
