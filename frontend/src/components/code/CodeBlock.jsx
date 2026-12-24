import { useEffect, useState } from 'react'
import DOMPurify from 'dompurify'
import { codeToHtml } from 'shiki'

// Shiki output is structurally limited (pre/code/span + class/style/tabindex), but we
// run it through DOMPurify so any future highlighter regression cannot
// introduce <script>, event handlers, or javascript: URLs into the DOM.
const SHIKI_PURIFY_CONFIG = {
  ALLOWED_TAGS: ['pre', 'code', 'span', 'br'],
  ALLOWED_ATTR: ['class', 'style', 'tabindex'],
}

export default function CodeBlock({ code, language = 'python', className = '' }) {
  const [html, setHtml] = useState('')

  useEffect(() => {
    const highlight = async () => {
      try {
        const result = await codeToHtml(code, {
          lang: language,
          theme: 'github-dark',
        })
        setHtml(DOMPurify.sanitize(result, SHIKI_PURIFY_CONFIG))
      } catch (error) {
        console.error('Shiki highlighting failed:', error)
        setHtml('')
      }
    }

    highlight()
  }, [code, language])

  const boxClass = `bg-[#0d1117] rounded-lg overflow-hidden border border-dark-border text-sm [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:-outline-offset-2 ${className}`

  // Plain code takes the same space as the highlighted one, so the page doesn't
  // move under the reader when the highlighter is ready.
  if (!html) return <div className={boxClass}><pre><code>{code}</code></pre></div>

  return <div className={boxClass} dangerouslySetInnerHTML={{ __html: html }} />
}
