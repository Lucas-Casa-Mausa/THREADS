import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { progressAPI } from '../lib/api'
import { useProgressStore } from './progressStore'
import { useUserStore } from './userStore'

const ana = { id: 'ana', username: 'ana' }
const bia = { id: 'bia', username: 'bia' }

const sections = () => useProgressStore.getState().completedSections
const markComplete = (section) => useProgressStore.getState().markComplete(section)
const hydrate = () => useProgressStore.getState().hydrateFromBackend()
const remote = (...names) => ({ data: names.map((section) => ({ section, completed: true })) })

describe('progressStore', () => {
  let getProgress
  let updateProgress

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState({ user: null, token: null, isAuthenticated: false })
    useProgressStore.setState({ completedSections: [] })
    getProgress = vi.spyOn(progressAPI, 'getProgress').mockResolvedValue(remote())
    updateProgress = vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('clears the progress on logout', () => {
    useUserStore.getState().login(ana, 't1')
    markComplete('hero')

    useUserStore.getState().logout()

    expect(sections()).toEqual([])
    expect(JSON.parse(localStorage.getItem('progress-storage')).state.completedSections).toEqual([])
  })

  it('clears the progress when another account replaces the current one', () => {
    useUserStore.getState().login(ana, 't1')
    markComplete('hero')

    useUserStore.getState().login(bia, 't2')

    expect(sections()).toEqual([])
  })

  it('keeps anonymous progress on login and sends what the server is missing', async () => {
    markComplete('hero')
    markComplete('timeline')
    expect(updateProgress).not.toHaveBeenCalled()
    getProgress.mockResolvedValue(remote('timeline', 'code'))

    useUserStore.getState().login(ana, 't1')
    await hydrate()

    expect(sections().toSorted()).toEqual(['code', 'hero', 'timeline'])
    expect(updateProgress.mock.calls).toEqual([[{ section: 'hero', completed: true }]])
  })

  it('sends a section completed during the hydrate only once', async () => {
    useUserStore.getState().login(ana, 't1')

    const pending = hydrate()
    markComplete('hero')
    await pending

    expect(sections()).toEqual(['hero'])
    expect(updateProgress).toHaveBeenCalledTimes(1)
  })

  it('sends missing sections once when hydrates overlap', async () => {
    markComplete('hero')
    useUserStore.getState().login(ana, 't1')

    await Promise.all([hydrate(), hydrate()])

    expect(sections()).toEqual(['hero'])
    expect(updateProgress).toHaveBeenCalledTimes(1)
  })

  it('ignores a hydrate response that arrives after logout', async () => {
    getProgress.mockResolvedValue(remote('hero'))
    useUserStore.getState().login(ana, 't1')

    const pending = hydrate()
    useUserStore.getState().logout()
    markComplete('code')
    await pending

    expect(sections()).toEqual(['code'])
    expect(updateProgress).not.toHaveBeenCalled()
  })

  it('ignores a hydrate response that arrives after switching accounts', async () => {
    getProgress.mockResolvedValue(remote('hero'))
    useUserStore.getState().login(ana, 't1')

    const pending = hydrate()
    useUserStore.getState().logout()
    useUserStore.getState().login(bia, 't2')
    await pending

    expect(sections()).toEqual([])
    expect(updateProgress).not.toHaveBeenCalled()
  })
})
