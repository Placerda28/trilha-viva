import { Suspense } from 'react'
import PalcoAssinantes from '@/components/gestao/palco/PalcoAssinantes'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><PalcoAssinantes /></Suspense>
}
