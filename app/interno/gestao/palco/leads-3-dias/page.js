import { Suspense } from 'react'
import PalcoLeads from '@/components/gestao/palco/PalcoLeads'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><PalcoLeads tipo="3" /></Suspense>
}
