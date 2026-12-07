import { Suspense } from 'react'
import PalcoDownloads from '@/components/gestao/palco/PalcoDownloads'
import { Esqueleto } from '@/components/gestao/Estados'

// O layout e a API conferem a permissão; o período vem da URL.
export default function Pagina() {
  return <Suspense fallback={<Esqueleto />}><PalcoDownloads /></Suspense>
}
