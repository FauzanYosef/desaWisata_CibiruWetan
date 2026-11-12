import { cn } from '@/lib/utils'
export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div aria-hidden className={cn('skeleton rounded-xl', className)} {...p} />
