import { Suspense } from 'react'
import PalcoVisao from '@/components/gestao/palco/PalcoVisao'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><PalcoVisao /></Suspense>
}
