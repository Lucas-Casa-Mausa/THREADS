import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import { useProgressStore } from '../../store/progressStore'
import SplitTerminal from './SplitTerminal'

// Shiki loads its grammars asynchronously, which is irrelevant here
vi.mock('./CodeBlock', () => ({ default: ({ code }) => <pre>{code}</pre> }))

describe('SplitTerminal', () => {
  let view
  beforeEach(async () => {
    useProgressStore.getState().reset()
    view = await render(<SplitTerminal />)
  })
  afterEach(() => view.unmount())

  it('keeps the approach when the kind of work changes', async () => {
    await view.click('Threads')
    expect(view.text()).toContain('Total: 2.0 s')
    await view.click('Cálculo')
    expect(view.text()).toContain('ThreadPoolExecutor')
    expect(view.text()).toContain('Total: 2.8 s')
  })

  it('completes the section after every approach was opened', async () => {
    await view.click('Threads')
    await view.click('asyncio')
    expect(useProgressStore.getState().completedSections).toEqual([])
    await view.click('Processos')
    expect(useProgressStore.getState().completedSections).toEqual(['code'])
  })
})
