import { NextResponse } from 'next/server'
import { assinaturaValida, buscarPagamento, idPagamentoValido, mpConfigurado, resumirPagamento } from '@/lib/mercadopago'
import { acharOuCriar, registrarCompra, criarToken } from '@/lib/clientes'
import { enviarCriarSenha } from '@/lib/email'
import { normalizarEmail } from '@/lib/sessao'
import { enviarEventoMeta } from '@/lib/meta'
import { site } from '@/lib/site'
import { getDB } from '@/lib/d1'
import { reverterCompra } from '@/lib/afiliados/venda'
import { cancelarReservaCupom, desfazerEnvioAcesso, estenderReservaCupom, reservarEnvioAcesso } from '@/lib/gestao/cupons'
import { marcarCarrinhosPagos } from '@/lib/carrinhos'
import { marcarLeadComprou } from '@/lib/leads'
import { gravarRastreioCompra } from '@/lib/rastreio-compra'
import { ehTeste, enviarMetaSeReal } from '@/lib/teste'
import { enviarAcessoLiberado } from '@/lib/whatsapp-acesso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// O aviso do Mercado Pago faz o mesmo papel do aviso da Stripe
// (app/api/webhook): é o caminho de quem FECHA A ABA depois de pagar. Grava a
// compra e manda por e-mail o link para criar a senha.
//
// Uma diferença importa: o Mercado Pago avisa o mesmo pagamento várias vezes
// (quando ele nasce, quando o Pix cai, a cada atualização). O acesso sai uma
// vez só (compras.acesso_enviado_em). Devolve false se nem o e-mail nem o
// WhatsApp saíram: o aviso responde erro e o Mercado Pago reenvia.
async function liberarAcesso(r, teste) {
  const email = normalizarEmail(r.email)
  if (!email) {
    console.error('mp webhook sem e-mail', r.pagamentoId)
    return true
  }
  const cliente = await acharOuCriar({ email, nome: r.nome })
  if (!cliente) {
    console.error('mp webhook sem banco', r.pagamentoId)
    return true
  }
  await registrarCompra({
    clienteId: cliente.id,
    sessionId: r.compraId,
    paymentIntent: r.pagamentoId,
    valor: r.valorCentavos,
    moeda: r.moeda,
    forma: r.forma,
    cupom: r.cupom,
    referencia: r.referencia,
    teste,
    afiliado: r.afiliado,
    financeiro: r.financeiro,
    aprovadoEm: r.aprovadoEm,
    telefone: r.telefone,
    atualizadoEm: r.atualizadoEm,
  })
  try {
    await marcarLeadComprou(getDB(), email, teste, r.compraId)
  } catch (err) {
    // Acompanhamento do lead nunca pode impedir a entrega da compra.
    console.error('mp marcar lead comprado', r.pagamentoId, err?.message)
  }
  if (!(await reservarEnvioAcesso(getDB(), r.compraId))) return true

  let saiu = false
  try {
    const token = await criarToken({ clienteId: cliente.id, tipo: 'criar_senha', horas: 24 * 7 })
    if (!token) return false
    saiu = await enviarCriarSenha({ para: email, nome: r.nome, token })
    // O mesmo link também pelo WhatsApp, para quem fechou a tela do Mercado
    // Pago sem voltar ao site. Só sai depois que a Meta aprovar o modelo e o
    // WA_ACESSO estiver "ativo"; nunca derruba o aviso (ver lib/whatsapp-acesso.js).
    const whatsapp = await enviarAcessoLiberado(process.env, getDB(), { telefone: r.telefone, nome: r.nome, token })
    if (whatsapp !== 'desligado') console.log('whatsapp acesso liberado', whatsapp, r.pagamentoId)
    saiu = saiu || whatsapp === 'enviado' || whatsapp === 'pendente'
  } catch (err) {
    console.error('mp enviar acesso', r.pagamentoId, err?.message)
  } finally {
    if (!saiu) {
      console.error('mp acesso não saiu; o próximo aviso tenta de novo', r.pagamentoId)
      await desfazerEnvioAcesso(getDB(), r.compraId).catch((err) => console.error('mp desfazer acesso', err?.message))
    }
  }
  return saiu
}

export async function POST(req) {
  const segredo = process.env.MP_WEBHOOK_SECRET
  if (!mpConfigurado() || !segredo) {
    return NextResponse.json({ received: true, skipped: 'not_configured' })
  }

  const url = new URL(req.url)
  let corpo = {}
  try {
    corpo = await req.json()
  } catch {
    /* sem corpo: o id vem do endereço */
  }

  const dataId = url.searchParams.get('data.id') || String(corpo?.data?.id || '')
  const tipo = url.searchParams.get('type') || corpo?.type || ''

  const ok = await assinaturaValida({
    assinatura: req.headers.get('x-signature'),
    requestId: req.headers.get('x-request-id'),
    dataId,
    segredo,
  })
  if (!ok) {
    return NextResponse.json({ error: 'assinatura inválida' }, { status: 400 })
  }

  if (tipo !== 'payment' || !idPagamentoValido(dataId)) {
    return NextResponse.json({ received: true, ignored: tipo || 'sem tipo' })
  }

  // O aviso só diz "o pagamento X mudou". O estado verdadeiro é consultado
  // direto no Mercado Pago, com a nossa chave. Se a consulta cair (rede, 429 ou
  // 5xx), responder 200 perdia a compra de quem pagou: o erro pede o reenvio
  // (auditoria de 07/11/2026, B1).
  let pagamento
  try {
    pagamento = await buscarPagamento(dataId)
  } catch (err) {
    console.error('mp consultar pagamento', dataId, err?.message)
    // Rede, timeout, 429 e 5xx passam sozinhos: vale o reenvio. 4xx (pagamento
    // que não existe, como o "Simular notificação" do painel) não muda.
    const status = Number(err?.status)
    if (!status || status === 429 || status >= 500) return NextResponse.json({ received: false }, { status: 500 })
    return NextResponse.json({ received: true })
  }

  let entregue = true
  try {
    const r = resumirPagamento(pagamento)
    if (r.status === 'paid') {
      // Compra para a Meta só pelo servidor (o Pixel não carrega na /sucesso,
      // cujo endereço traz a chave da compra). O Mercado Pago avisa o mesmo
      // pagamento várias vezes; a Meta descarta as repetições pelo id.
      const teste = await ehTeste(getDB(), r)
      const meta = await enviarMetaSeReal(teste, {
        nome: 'Purchase',
        // mp_<número>: não é segredo. A referência aleatória é a chave da
        // compra e não sai para a Meta (achado M-3 de 19/10).
        id: r.compraId,
        email: r.email,
        telefone: r.telefone,
        nomeCliente: r.nome,
        ...r.rastreio,
        url: `${site.url}/sucesso`,
        valor: r.valorCentavos / 100,
        moeda: String(r.moeda || 'brl').toUpperCase(),
        referencia: r.compraId,
      }, enviarEventoMeta)
      try {
        entregue = await liberarAcesso(r, teste)
      } catch (err) {
        // Banco fora do ar ao gravar a compra: o reenvio do aviso tenta de novo.
        console.error('mp liberar acesso', r.pagamentoId, err?.message)
        entregue = false
      }
      try {
        // Origem da venda e resultado do envio à Meta, na própria compra.
        await gravarRastreioCompra(getDB(), { compraId: r.compraId, origem: r.utm, metaStatus: meta.status })
      } catch (err) {
        // Acompanhamento: nunca pode atrapalhar a compra já liberada.
        console.error('mp gravar rastreio', r.pagamentoId, err?.message)
      }
      try {
        await marcarCarrinhosPagos(getDB(), { referencia: r.referencia, email: r.email })
      } catch (err) {
        // O carrinho é acompanhamento: a compra já foi liberada e não pode ser
        // prejudicada por uma falha nesta atualização.
        console.error('mp marcar carrinhos pagos', r.pagamentoId, err?.message)
      }
    } else if (r.status === 'pending' && r.cupom && r.referencia) {
      // Pix gerado ou cartão em análise: segura a vaga do cupom até a
      // resposta final.
      await estenderReservaCupom(getDB(), r.referencia)
    } else if (r.status === 'revertido') {
      // Reembolso, chargeback ou mediação: tira o acesso e estorna a comissão. Pagamento que
      // nunca virou compra é ignorado. Sem evento de compra para a Meta.
      // Se falhar no banco, o erro vira 500 (abaixo): o Mercado Pago reenvia e a repetição é
      // idempotente. Engolir o erro deixaria o acesso liberado para sempre.
      try {
        await reverterCompra(getDB(), r.compraId, r.estadoCompra, r.atualizadoEm)
      } catch (err) {
        console.error('mp reverter compra', r.pagamentoId, err?.message)
        entregue = false
      }
    } else if (r.status === 'failed' && r.cupom && r.referencia) {
      // Pagamento recusado ou cancelado: devolve a vaga na hora, para outra
      // pessoa poder usar o cupom sem esperar a reserva vencer.
      await cancelarReservaCupom(getDB(), r.referencia)
    }
  } catch (err) {
    // Nunca devolver erro por uma falha nossa: o Mercado Pago reenviaria o
    // aviso sem parar. O log é o que permite achar o caso e resolver na mão.
    // O "Simular notificação" do painel cai aqui (pagamento que não existe).
    console.error('mp liberar acesso', dataId, err?.message)
  }

  // Única exceção à regra acima: o acesso de quem pagou não saiu. O erro faz o
  // Mercado Pago reenviar o aviso, e o reenvio tenta mandar de novo.
  if (!entregue) return NextResponse.json({ received: false }, { status: 500 })
  return NextResponse.json({ received: true })
}
