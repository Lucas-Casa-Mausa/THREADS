import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../test/render'
import { mockQuizApi } from '../test/quizApi'
import { useProgressStore } from '../store/progressStore'
import { useUserStore } from '../store/userStore'
import { progressAPI } from '../lib/api'
import Home from './Home'

// Shiki loads its grammars asynchronously, which is irrelevant here
vi.mock('../components/code/CodeBlock', () => ({ default: ({ code }) => <pre>{code}</pre> }))

const page = <HelmetProvider><MemoryRouter><Home /></MemoryRouter></HelmetProvider>

describe('Home', () => {
  let view

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState(useUserStore.getInitialState())
    useProgressStore.setState({ completedSections: [] })
    mockQuizApi()
    vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
  })

  afterEach(async () => {
    await view.unmount()
    vi.restoreAllMocks()
  })

  it('does not count what the previous user did in a lesson', async () => {
    useUserStore.getState().login({ id: 'ana' }, 't1')
    view = await render(page)
    const open = (label) => act(async () =>
      [...view.container.querySelectorAll('#code button')].find((b) => b.textContent === label).click())
    await open('Threads')
    await open('asyncio')

    await act(async () => useUserStore.getState().logout())
    await act(async () => useUserStore.getState().login({ id: 'bia' }, 't2'))
    await open('Processos')

    expect(useProgressStore.getState().completedSections).not.toContain('code')
  })
})
