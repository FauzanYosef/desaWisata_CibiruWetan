import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', {
  variants: {
    variant: {
      default: 'bg-forest-50 text-forest',
      sand: 'bg-sand text-forest',
      sage: 'bg-sage-100 text-forest-700',
      outline: 'border border-line text-ink-soft',
      draft: 'bg-stone-200 text-stone-700',
      review: 'bg-amber-100 text-amber-800',
      published: 'bg-emerald-100 text-emerald-800',
      archived: 'bg-slate-200 text-slate-600',
      danger: 'bg-red-100 text-red-800',
      demo: 'bg-amber-100 text-amber-900',
    },
  },
  defaultVariants: { variant: 'default' },
})
export function Badge({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...p} />
}
