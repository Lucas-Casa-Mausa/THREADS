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
  let scrolledTo

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState(useUserStore.getInitialState())
    useProgressStore.setState({ completedSections: [] })
    mockQuizApi()
    vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
    scrolledTo = []
    // jsdom has no layout, so it doesn't implement this
    Element.prototype.scrollIntoView = function () { scrolledTo.push(this.id) }
  })

  afterEach(async () => {
    await view.unmount()
    window.location.hash = ''
    delete Element.prototype.scrollIntoView
    delete document.fonts
    vi.restoreAllMocks()
  })

  it('opens at the section of a direct link', async () => {
    window.location.hash = '#code'
    view = await render(page)
    expect(scrolledTo).toEqual(['code'])
  })

  it.each([
    ['aligns it again', null, ['code', 'code']],
    ['leaves the page alone if the reader has scrolled', 'wheel', ['code']],
  ])('when the web fonts change the height of the text, %s', async (_, event, expected) => {
    let fontsReady
    document.fonts = { ready: new Promise((resolve) => { fontsReady = resolve }) }
    window.location.hash = '#code'
    view = await render(page)
    if (event) window.dispatchEvent(new Event(event))
    await act(async () => fontsReady())
    expect(scrolledTo).toEqual(expected)
  })

  it.each(['', '#nothing', '#%'])('stays at the top when the hash is "%s"', async (hash) => {
    window.location.hash = hash
    view = await render(page)
    expect(scrolledTo).toEqual([])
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
