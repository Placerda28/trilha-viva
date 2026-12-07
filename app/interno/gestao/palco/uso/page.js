import { Suspense } from 'react'
import PalcoUso from '@/components/gestao/palco/PalcoUso'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><PalcoUso /></Suspense>
}
