import { getDB } from '@/lib/d1'
import { FalhaPalco } from '@/lib/gestao/palco'
import { buscarEmails, emailCadastrado, listarLiberacoes, normalizarEmail, validarLiberacao } from '@/lib/gestao/palco-liberacoes'
import { apiPalco, jsonPalco, palcoDB, rotaPalco } from '@/lib/gestao/palco-rota'
import { MSG_SO_MASTER } from '@/lib/gestao/permissao'
import { gravarRegistro } from '@/lib/gestao/registro'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Liberação gratuita do Palco: só o master (dá acesso sem pagar).
const soMaster = (admin) => {
  if (admin.papel !== 'master') throw new FalhaPalco(MSG_SO_MASTER, 403)
}

export const GET = rotaPalco(async (req, admin) => {
  soMaster(admin)
  const busca = req.nextUrl.searchParams.get('busca')
  if (busca !== null) return jsonPalco({ ok: true, emails: await buscarEmails(palcoDB(), getDB(), busca) })
  return jsonPalco({ ok: true, liberacoes: await listarLiberacoes(palcoDB()) })
})

export const POST = rotaPalco(async (req, admin) => {
  soMaster(admin)
  const corpo = await req.json().catch(() => null)

  if (corpo?.acao === 'revogar') {
    const email = normalizarEmail(corpo.email)
    const r = await apiPalco()('/api/admin/revogar', { email, so_cortesia: true })
    await gravarRegistro(getDB(), { quem: admin.cliente.email, acao: 'palco_liberacao_revogada', alvo: email })
    return jsonPalco({ ok: true, encerradas: r.acessos_encerrados })
  }

  const v = validarLiberacao(corpo)
  if (!v.ok) return jsonPalco({ ok: false, campo: v.campo, erro: v.erro }, 400)
  if (!(await emailCadastrado(palcoDB(), getDB(), v.dados.email))) {
    return jsonPalco({ ok: false, campo: 'email', erro: 'Não achei esse e-mail entre os clientes cadastrados (site ou Palco).' }, 400)
  }
  const r = await apiPalco()('/api/admin/liberar', v.dados)
  await gravarRegistro(getDB(), {
    quem: admin.cliente.email, acao: 'palco_liberacao', alvo: v.dados.email,
    detalhe: { plano: v.dados.plano, dias: v.dados.dias },
  })
  return jsonPalco({ ok: true, liberacao: r })
})
