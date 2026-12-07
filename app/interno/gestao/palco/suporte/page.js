import { Suspense } from 'react'
import Palco from '@/components/gestao/Palco'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><Palco /></Suspense>
}
