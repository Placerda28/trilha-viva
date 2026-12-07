// Ticket de checkout do Palco a partir de um token da Supabase. O token fica
// no servidor: a página só recebe o ticket (15 minutos, uma compra).
const API = (process.env.PALCO_API || process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev').replace(/\/+$/, '')

// Devolve { ticket } ou { erro, status }.
export async function pedirTicketPalco(token) {
  try {
    const r = await fetch(API + '/api/assinatura/ticket', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    })
    const dados = await r.json().catch(() => ({}))
    if (r.ok && typeof dados.ticket === 'string') return { ticket: dados.ticket }
    if (r.status === 429 || r.status === 403) return { erro: dados.mensagem || 'Não consegui abrir a assinatura agora.', status: r.status }
    console.error('ticket palco', r.status, dados.codigo)
  } catch (err) {
    console.error('ticket palco', err?.message)
  }
  return { erro: 'Não consegui abrir a assinatura agora. Tente de novo em instantes.', status: 502 }
}
