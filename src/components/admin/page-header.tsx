import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export function PageHeader({ title, description, crumbs = [], actions }: { title: string; description?: string; crumbs?: { label: string; href?: string }[]; actions?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-soft">
          <li><Link href="/admin/dashboard" className="hover:underline">Dashboard</Link></li>
          {crumbs.map((c, i) => <li key={i} className="flex items-center gap-1.5"><ChevronRight className="size-3.5" />{c.href ? <Link href={c.href} className="hover:underline">{c.label}</Link> : <span className="text-ink">{c.label}</span>}</li>)}
        </ol>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-display text-4xl text-forest">{title}</h1>{description && <p className="mt-1 max-w-2xl text-ink-soft">{description}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  )
}
