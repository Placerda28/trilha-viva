import { getDB } from '@/lib/d1'
import { formatarCelular, gerarCsv } from '@/lib/gestao/csv'
import { validarPeriodo } from '@/lib/gestao/datas'
import { FalhaPalco } from '@/lib/gestao/palco'
import {
  downloadsPalco, listarAssinantes, listarCobrancas, listarLeadsTeste, resumoPalco, usoPalco,
} from '@/lib/gestao/palco-dados'
import { semValores } from '@/lib/gestao/palco-metricas'
import { jsonPalco, palcoDB, rotaPalco } from '@/lib/gestao/palco-rota'
import { naoEncontrado } from '@/lib/gestao/permissao'
import { telefoneSemPais } from '@/lib/whatsapp-meta'
import { registrarExportacao } from '@/lib/gestao/registro'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Uma rota para as telas do Palco: ?visao=resumo|assinantes|cobrancas|leads3|leads7|downloads|uso.
// Valores em dinheiro só para o master (decisão de 07/12/2026): o membro recebe tudo sem eles,
// e Cobranças devolve 403.
const VISOES = ['resumo', 'assinantes', 'cobrancas', 'leads3', 'leads7', 'downloads', 'uso']
const SO_MASTER = ['cobrancas']

const dataBr = (s) => (s ? new Date((s - 10800) * 1000).toISOString().slice(0, 16).replace('T', ' ').replace(/(\d+)-(\d+)-(\d+)/, '$3/$2/$1') : '')

function csvLeads(dados, tipo, periodo) {
  const cabecalho = ['Nome', 'E-mail', 'WhatsApp', 'Aceita ofertas', 'Forma', 'Início do teste', 'Fim do teste', 'Comprou', 'Comprou em']
  const linhas = dados.leads.map((l) => [l.nome || '', l.email || '', formatarCelular(telefoneSemPais(l.celular)), l.consentimento ? 'Sim' : 'Não',
    l.forma === 'app' ? 'App sem conta' : 'Conta', dataBr(l.inicio), dataBr(l.fim), l.comprou ? 'Sim' : 'Não', dataBr(l.comprou_em)])
  return new Response(gerarCsv(cabecalho, linhas), {
    headers: {
      'Cache-Control': 'no-store, max-age=0', 'X-Robots-Tag': 'noindex',
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="palco-leads-${tipo}-dias-${periodo.de}-a-${periodo.ate}.csv"`,
    },
  })
}

export const GET = rotaPalco(async (req, admin) => {
  const p = req.nextUrl.searchParams
  const visao = p.get('visao') || 'resumo'
  if (!VISOES.includes(visao)) throw new FalhaPalco('Visão inválida.', 400)
  const master = admin.papel === 'master'
  if (SO_MASTER.includes(visao) && !master) throw new FalhaPalco('Só o Administrador Master vê os valores do Palco.', 403)

  const periodo = validarPeriodo(p.get('de'), p.get('ate'))
  if (!periodo.ok) throw new FalhaPalco(periodo.erro, 400)
  const agrupar = ['dia', 'semana', 'mes'].includes(p.get('agrupar')) ? p.get('agrupar') : 'dia'
  const pagina = Math.max(1, Math.min(10000, Number.parseInt(p.get('pagina') || '1', 10) || 1))
  const busca = String(p.get('q') || '').slice(0, 80)
  const db = palcoDB()

  let dados
  if (visao === 'resumo') {
    const ate = p.get('previsao_ate')
    if (ate !== null && !validarPeriodo(ate, ate).ok) throw new FalhaPalco('Data de previsão inválida.', 400)
    dados = await resumoPalco(db, periodo, agrupar, undefined, ate)
    if (!master) {
      delete dados.previsao
      for (const faixa of Object.values(dados.vendas_agora)) {
        delete faixa.mensal.centavos
        delete faixa.anual.centavos
      }
    }
  } else if (visao === 'assinantes') dados = await listarAssinantes(db, { busca, estado: p.get('estado') || '', pagina })
  else if (visao === 'cobrancas') dados = await listarCobrancas(db, periodo, pagina)
  else if (visao === 'downloads') dados = await downloadsPalco(db, periodo, agrupar)
  else if (visao === 'uso') dados = await usoPalco(db, periodo, agrupar)
  else {
    const tipo = visao === 'leads7' ? '7' : '3'
    const csv = p.get('formato') === 'csv'
    dados = await listarLeadsTeste(db, { tipo, periodo, busca, pagina, todos: csv })
    if (csv) {
      if (dados.leads.length > 5000) throw new FalhaPalco('O período tem mais de 5000 linhas. Escolha um período menor.', 400)
      const recusa = await registrarExportacao(getDB(), admin, `palco-leads-${tipo}-dias`, { de: periodo.de, ate: periodo.ate, linhas: dados.leads.length })
      if (recusa) return recusa
      return csvLeads(dados, tipo, periodo)
    }
  }
  return jsonPalco({ ok: true, master, de: periodo.de, ate: periodo.ate, agrupar, ...(master ? dados : semValores(dados)) })
})

export const POST = naoEncontrado
export const PUT = naoEncontrado
export const PATCH = naoEncontrado
export const DELETE = naoEncontrado
