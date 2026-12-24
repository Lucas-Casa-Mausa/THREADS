import { act } from 'react'
import { codeToHtml } from 'shiki'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import CodeBlock from './CodeBlock'

vi.mock('shiki', () => ({ codeToHtml: vi.fn() }))

const code = 'if a < b:\n    print("oi")'

describe('CodeBlock', () => {
  let view

  afterEach(async () => {
    await view.unmount()
    vi.restoreAllMocks()
  })

  // Anything shorter would push the page down once the highlighted code arrives
  it('shows the plain code while the highlighter loads', async () => {
    let finish
    codeToHtml.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    view = await render(<CodeBlock code={code} />)
    expect(view.container.querySelector('pre').textContent).toBe(code)

    await act(async () => finish('<pre class="shiki"><code>pronto</code></pre>'))
    expect(view.container.querySelector('pre.shiki').textContent).toBe('pronto')
  })

  it('keeps the plain code when highlighting fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    codeToHtml.mockRejectedValue(new Error('no grammar'))
    view = await render(<CodeBlock code={code} />)
    expect(view.container.querySelector('pre').textContent).toBe(code)
  })
})
