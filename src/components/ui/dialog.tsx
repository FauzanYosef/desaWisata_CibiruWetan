'use client'
import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import * as AD from '@radix-ui/react-alert-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close
export const DialogTitle = D.Title
export const DialogDescription = D.Description

export function DialogContent({ className, children, ...p }: React.ComponentPropsWithoutRef<typeof D.Content>) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-[1000] bg-ink/50 backdrop-blur-[2px] data-[state=open]:animate-in" />
      <D.Content
        className={cn('fixed left-1/2 top-1/2 z-[1001] max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-lift focus:outline-none', className)}
        {...p}
      >
        {children}
        <D.Close className="absolute right-4 top-4 rounded-full p-1.5 text-ink-soft hover:bg-sand" aria-label="Tutup">
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  )
}

/** Dialog konfirmasi (AlertDialog) untuk tindakan destruktif. */
export function ConfirmDialog({
  trigger, title, description, confirmLabel = 'Ya, lanjutkan', destructive, onConfirm, open, onOpenChange,
}: {
  trigger?: React.ReactNode; title: string; description?: string; confirmLabel?: string; destructive?: boolean
  onConfirm: () => void | Promise<void>; open?: boolean; onOpenChange?: (o: boolean) => void
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <AD.Trigger asChild>{trigger}</AD.Trigger>}
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-[1000] bg-ink/50" />
        <AD.Content className="fixed left-1/2 top-1/2 z-[1001] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-lift">
          <AD.Title className="text-lg font-bold text-ink">{title}</AD.Title>
          {description && <AD.Description className="mt-2 text-sm text-ink-soft">{description}</AD.Description>}
          <div className="mt-6 flex justify-end gap-2">
            <AD.Cancel asChild><Button variant="ghost">Batal</Button></AD.Cancel>
            <AD.Action asChild><Button variant={destructive ? 'destructive' : 'default'} onClick={() => void onConfirm()}>{confirmLabel}</Button></AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}
