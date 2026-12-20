export const precosPalco = {
  mensal: 1990,
  anual: 11990,
  'acervo-vitalicio': 8990,
}

export const ROTAS_COMPRA_PALCO = ['/palco/assinar', '/palco/assinar/obrigado', '/palco/vs']

export function rotaCompraPalco(caminho) {
  return ROTAS_COMPRA_PALCO.includes(caminho)
}

export function retirarTicket(endereco) {
  const url = new URL(endereco)
  const ticket = url.searchParams.get('t') || null
  const tinhaTicket = url.searchParams.has('t')
  url.searchParams.delete('t')
  return { ticket, tinhaTicket, endereco: url.pathname + url.search + url.hash }
}

// origem: a última UTM do cookie tv_origem, para a gestão saber de onde veio a assinatura.
export function montarPedidoPalco(ticket, plano, cupom = '', origem = null) {
  if (typeof ticket !== 'string' || !ticket.trim() || !Object.hasOwn(precosPalco, plano)) {
    return null
  }
  const codigo = String(cupom || '').trim().toUpperCase()
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket, plano, ...(codigo ? { cupom: codigo } : {}), ...(origem ? { origem } : {}) }),
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  }
}

export function destinoMercadoPago(endereco) {
  try {
    const url = new URL(endereco)
    const host = url.hostname
    const mercadoPago = ['mercadopago.com.br', 'mercadopago.com'].some(
      (dominio) => host === dominio || host.endsWith('.' + dominio),
    )
    if (url.protocol === 'https:' && mercadoPago && !url.username && !url.password && !url.port) {
      return url.href
    }
  } catch {
    // Resposta ausente ou endereço inválido.
  }
  return null
}

export function retornoPalco(busca) {
  const status = busca.get('status') || busca.get('collection_status')
  if (status === 'approved') {
    return {
      titulo: 'Pagamento recebido.',
      texto: 'Baixe o Palco e entre com o mesmo e-mail: o acesso já está liberado. Se o Palco estiver aberto, ele libera sozinho em alguns segundos.',
    }
  }
  if (['rejected', 'failure', 'failed', 'cancelled', 'canceled'].includes(status)) {
    return {
      titulo: 'Pagamento não aprovado.',
      texto: 'Volte à página de assinatura para tentar de novo.',
    }
  }
  if (['pending', 'in_process', 'in_review'].includes(status)) {
    return {
      titulo: 'Pagamento pendente.',
      texto: 'Aguarde a confirmação do Mercado Pago. Depois da aprovação, é só entrar no Palco com o mesmo e-mail.',
    }
  }
  return {
    titulo: 'Confira seu pagamento no Palco',
    texto: 'Entre no Palco com o mesmo e-mail para acompanhar a liberação do acesso.',
  }
}
