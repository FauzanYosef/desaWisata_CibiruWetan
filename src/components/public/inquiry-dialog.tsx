'use client'
import { MessageSquareText } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ContactForm } from './contact-form'

export function InquiryDialog({ packageName }: { packageName: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="lg" className="w-full"><MessageSquareText />Kirim Formulir Inquiry</Button></DialogTrigger>
      <DialogContent>
        <DialogTitle className="font-display text-2xl text-forest">Inquiry Paket</DialogTitle>
        <DialogDescription className="mb-5 mt-1 text-sm text-ink-soft">{packageName} — sampaikan rencana kunjungan Anda, pengelola akan menghubungi balik.</DialogDescription>
        <ContactForm kind="inquiry_paket" referenceLabel={packageName} defaultMessage={`Halo, saya ingin bertanya tentang paket "${packageName}". Rencana tanggal/jumlah peserta: `} compact />
      </DialogContent>
    </Dialog>
  )
}
