import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

export function EmptyState({ title = 'Belum ada data', description, action, className, icon }: { title?: string; description?: string; action?: React.ReactNode; className?: string; icon?: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/60 px-6 py-16 text-center', className)}>
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-forest-50 text-forest">{icon ?? <Inbox className="size-6" />}</div>
      <p className="font-display text-xl text-forest">{title}</p>
      {description && <p className="mt-2 max-w-md text-sm text-ink-soft">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
