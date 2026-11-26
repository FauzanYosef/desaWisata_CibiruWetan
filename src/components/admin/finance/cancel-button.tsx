'use client'
import { useState } from 'react'
import { Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cancelDebt, cancelDebtPayment, cancelExpense } from '@/features/finance/actions'
import { ReasonDialog, useAct } from './common'

const CONFIG = {
  expense: { fn: cancelExpense, title: 'Batalkan pengeluaran?', desc: 'Kas keluar dari pengeluaran ini akan dibalik (reversal). Data tetap tersimpan sebagai Dibatalkan.', ok: 'Pengeluaran dibatalkan' },
  debt: { fn: cancelDebt, title: 'Batalkan catatan ini?', desc: 'Catatan hutang/piutang ditandai Dibatalkan. Hanya bisa bila belum ada pembayaran.', ok: 'Catatan dibatalkan' },
  debt_payment: { fn: cancelDebtPayment, title: 'Batalkan pembayaran ini?', desc: 'Transaksi kasnya akan dibalik dan sisa hutang/piutang dihitung ulang.', ok: 'Pembayaran dibatalkan' },
} as const

export function CancelButton({ kind, id, label }: { kind: keyof typeof CONFIG; id: string; label: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const c = CONFIG[kind]
  return (
    <>
      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setOpen(true)} aria-label={`Batalkan ${label}`}><Ban />Batalkan</Button>
      <ReasonDialog open={open} onOpenChange={setOpen} title={c.title} description={c.desc} pending={pending}
        onConfirm={(r) => act(() => c.fn(id, r), c.ok, () => setOpen(false))} />
    </>
  )
}
