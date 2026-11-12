import { MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { whatsappLink } from '@/lib/utils'

export function WhatsAppButton({ phone, message, label = 'Hubungi via WhatsApp', variant = 'default', className }: { phone?: string | null; message?: string; label?: string; variant?: 'default' | 'outline' | 'light'; className?: string }) {
  const href = whatsappLink(phone, message)
  if (!href) return null
  return (
    <Button asChild size="lg" variant={variant} className={className}>
      <a href={href} target="_blank" rel="noopener noreferrer"><MessageCircle />{label}</a>
    </Button>
  )
}
