import 'server-only'
import { sanitizeRichText } from '@/lib/utils/sanitize'
import { cn } from '@/lib/utils'

/** Render HTML rich text. Disanitasi lagi saat render sebagai lapisan pertahanan kedua. */
export function RichContent({ html, className }: { html?: string | null; className?: string }) {
  if (!html) return null
  return <div className={cn('prose-village', className)} dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) ?? '' }} />
}
