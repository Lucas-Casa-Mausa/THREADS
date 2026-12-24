import { beforeEach, describe, expect, it, vi } from 'vitest'

const ana = { id: 'ana', username: 'ana' }
const bia = { id: 'bia', username: 'bia' }

// Each call loads the stores again, as a new tab does. All share localStorage.
const openTab = async () => {
  vi.resetModules()
  const { progressAPI } = await import('../lib/api')
  const { useProgressStore } = await import('./progressStore')
  const { useUserStore } = await import('./userStore')
  const { useQuiz } = await import('../hooks/useQuiz')
  vi.spyOn(progressAPI, 'getProgress').mockResolvedValue({ data: [] })
  const updateProgress = vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
  return {
    updateProgress,
    user: () => useUserStore.getState(),
    progress: () => useProgressStore.getState(),
    quiz: useQuiz,
  }
}

// jsdom only fires this in other windows, and here every tab is in the same one.
const notifyOtherTabs = (key = 'user-storage') =>
  window.dispatchEvent(new StorageEvent('storage', { key }))

describe('two tabs of the same browser', () => {
  let first
  let second

  beforeEach(async () => {
    localStorage.clear()
    first = await openTab()
    first.user().login(ana, 't1')
    first.progress().markComplete('hero')
    second = await openTab()
  })

  it('follows an account switch made in the other tab', () => {
    first.user().logout()
    first.user().login(bia, 't2')
    notifyOtherTabs()

    expect(second.user()).toMatchObject({ user: bia, isAuthenticated: true })
    expect(second.progress().completedSections).toEqual([])
  })

  it('starts the quiz over when the account changes in the other tab', () => {
    second.quiz.setState({ results: { q1: { is_correct: true } } })
    first.user().logout()
    notifyOtherTabs()

    expect(second.quiz.getState().results).toEqual({})
  })

  it('keeps the quiz when the session only expires in the other tab', () => {
    second.quiz.setState({ results: { q1: { is_correct: true } } })
    first.user().expireSession()
    first.user().login(ana, 't2')
    notifyOtherTabs()

    expect(second.quiz.getState().results).toEqual({ q1: { is_correct: true } })
  })

  it('does not send the progress of one account to the other', async () => {
    first.user().logout()
    first.user().login(bia, 't2')
    notifyOtherTabs()
    second.progress().markComplete('code')

    const reloaded = await openTab()
    await reloaded.progress().hydrateFromBackend()

    expect(reloaded.user().user).toEqual(bia)
    expect(reloaded.updateProgress.mock.calls).toEqual([[{ section: 'code', completed: true }]])
  })

  it('keeps the progress when the session expires in the other tab', () => {
    first.user().expireSession()
    notifyOtherTabs()

    expect(second.user().isAuthenticated).toBe(false)
    expect(second.progress().completedSections).toEqual(['hero'])
  })

  it('does not erase what the new account did before this tab noticed the switch', () => {
    first.user().logout()
    first.user().login(bia, 't2')
    first.progress().markComplete('timeline')
    notifyOtherTabs()

    const stored = JSON.parse(localStorage.getItem('progress-storage')).state
    expect(stored.completedSections).toEqual(['timeline'])
    expect(second.progress().completedSections).toEqual(['timeline'])
  })

  it('shows a section completed in the other tab', () => {
    first.progress().markComplete('timeline')
    notifyOtherTabs('progress-storage')

    expect(second.progress().completedSections).toEqual(['hero', 'timeline'])
  })
})
