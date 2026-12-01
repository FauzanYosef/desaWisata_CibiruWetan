'use client'
import { CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { markAllRead } from '@/features/notifications/actions'
import { useAct } from '@/components/admin/finance/common'

export function MarkAllReadButton() {
  const { pending, act } = useAct()
  return <Button variant="secondary" disabled={pending} onClick={() => act(markAllRead, 'Semua notifikasi ditandai dibaca')}><CheckCheck />Tandai semua dibaca</Button>
}
