import { StrictMode, act } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import api from './lib/api'
import { useProgressStore } from './store/progressStore'
import { useUserStore } from './store/userStore'

vi.mock('./pages/Home', () => ({ default: () => null }))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

describe('App boot with an ended session', () => {
  const originalAdapter = api.defaults.adapter
  let requests
  let root

  const boot = () => act(async () => root.render(<StrictMode><App /></StrictMode>))

  beforeEach(async () => {
    localStorage.clear()
    // What a browser that was logged in has in storage.
    localStorage.setItem(
      'user-storage',
      JSON.stringify({ state: { user: { id: 'ana' }, isAuthenticated: true }, version: 0 })
    )
    localStorage.setItem(
      'progress-storage',
      JSON.stringify({ state: { completedSections: ['hero'] }, version: 0 })
    )
    await useUserStore.persist.rehydrate()
    await useProgressStore.persist.rehydrate()

    requests = []
    api.defaults.adapter = async (config) => {
      requests.push(config)
      const response = { status: 401, data: {}, headers: {}, config }
      throw new AxiosError('HTTP 401', 'ERR_BAD_REQUEST', config, null, response)
    }
    root = createRoot(document.createElement('div'))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    api.defaults.adapter = originalAdapter
  })

  const expectLoggedOut = () => {
    expect(useUserStore.getState()).toMatchObject({ user: null, isAuthenticated: false })
    // Kept for when the same account logs in again
    expect(useProgressStore.getState().completedSections).toEqual(['hero'])
    const persisted = JSON.parse(localStorage.getItem('user-storage')).state
    expect(persisted.isAuthenticated).toBe(false)
  }

  it('logs out without calling the API when the token is gone', async () => {
    await boot()

    expectLoggedOut()
    expect(requests).toHaveLength(0)
  })

  it('logs out when the API rejects the token', async () => {
    localStorage.setItem('access_token', 'expired')

    await boot()

    await expect.poll(() => useUserStore.getState().isAuthenticated).toBe(false)
    expectLoggedOut()
    expect(localStorage.getItem('access_token')).toBeNull()
  })
})
