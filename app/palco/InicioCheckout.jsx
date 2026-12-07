import { retirarTicket } from '@/lib/palco-checkout.mjs'

// Executa na leitura do HTML, antes da hidratação e da coleta de origem.
const script = `{
  const dados = (${retirarTicket.toString()})(window.location.href);
  if (dados.tinhaTicket) {
    window.history.replaceState(window.history.state, '', dados.endereco);
    window.ticketPalco = dados.ticket;
  }
}`

export default function InicioCheckout() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />
}
