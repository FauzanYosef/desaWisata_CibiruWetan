'use client'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import { Bold, Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2, Unlink } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { MediaPicker } from './media-picker'

export function RichTextEditor({ value, onChange, invalid }: { value?: string | null; onChange: (html: string) => void; invalid?: boolean }) {
  const [lib, setLib] = useState(false)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: false }), Link.configure({ openOnClick: false, autolink: true }), Image, Placeholder.configure({ placeholder: 'Mulai menulis…' })],
    content: value || '',
    editorProps: { attributes: { class: 'prose-village px-4 py-3', 'aria-label': 'Editor konten' } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  })
  if (!editor) return <div className="skeleton h-56 rounded-xl" />

  const btn = (active: boolean, onClick: () => void, label: string, Icon: typeof Bold) => (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={active} className={cn('flex size-9 items-center justify-center rounded-lg hover:bg-sand', active && 'bg-forest text-white hover:bg-forest')}><Icon className="size-4" /></button>
  )
  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Alamat tautan (https://…)', prev ?? 'https://')
    if (url === null) return
    if (url === '') return void editor.chain().focus().unsetLink().run()
    if (!/^(https?:|mailto:|tel:|\/)/i.test(url)) return void window.alert('Gunakan URL http(s), mailto, tel, atau path internal.')
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-white', invalid ? 'border-red-600' : 'border-line focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/25')}>
      <div className="flex flex-wrap gap-0.5 border-b border-line bg-ivory p-1.5">
        {btn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), 'Tebal', Bold)}
        {btn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), 'Miring', Italic)}
        {btn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), 'Judul 2', Heading2)}
        {btn(editor.isActive('heading', { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), 'Judul 3', Heading3)}
        {btn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), 'Daftar poin', List)}
        {btn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), 'Daftar angka', ListOrdered)}
        {btn(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), 'Kutipan', Quote)}
        {btn(editor.isActive('link'), setLink, 'Tautan', Link2)}
        {editor.isActive('link') && btn(false, () => editor.chain().focus().unsetLink().run(), 'Hapus tautan', Unlink)}
        {btn(false, () => setLib(true), 'Sisipkan gambar', ImageIcon)}
        <span className="mx-1 w-px bg-line" />
        {btn(false, () => editor.chain().focus().undo().run(), 'Urungkan', Undo2)}
        {btn(false, () => editor.chain().focus().redo().run(), 'Ulangi', Redo2)}
      </div>
      <EditorContent editor={editor} />
      <MediaPicker open={lib} onOpenChange={setLib} onPick={(m) => editor.chain().focus().setImage({ src: m.url, alt: m.alt_text || m.filename }).run()} />
    </div>
  )
}
