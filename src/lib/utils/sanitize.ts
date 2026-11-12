import 'server-only'
import sanitizeHtml from 'sanitize-html'

/** Whitelist HTML untuk konten rich text (Tiptap). Menghapus script, event handler, dan URL berbahaya. */
export function sanitizeRichText(html: string | null | undefined) {
  if (!html) return html ?? null
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 's', 'u', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'hr', 'code', 'pre'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'title', 'width', 'height'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    transformTags: { a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, rel: 'noopener noreferrer nofollow' } }) },
  })
}
