import { Suspense } from 'react'
import WhatsappVendas from '@/components/gestao/WhatsappVendas'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><WhatsappVendas /></Suspense>
}
