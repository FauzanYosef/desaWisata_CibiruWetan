import { Container } from '@/components/public/section'
import { Skeleton } from '@/components/ui/skeleton'

export default function Loading() {
  return (
    <Container className="pt-40 pb-20" aria-busy="true" aria-label="Memuat">
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="mt-4 h-5 w-1/2" />
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[4/3]" />)}</div>
    </Container>
  )
}
