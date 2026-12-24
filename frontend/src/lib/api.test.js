import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import api, { authAPI, progressAPI } from './api'
import { useUserStore } from '../store/userStore'

const ana = { id: 'ana', username: 'ana' }
const bia = { id: 'bia', username: 'bia' }

const unauthorized = (config) =>
  Promise.reject(
    new AxiosError('HTTP 401', 'ERR_BAD_REQUEST', config, null, {
      status: 401,
      data: { detail: 'Invalid authentication credentials' },
      headers: {},
      config,
    })
  )

describe('401 responses', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState({ user: null, token: null, isAuthenticated: false })
    api.defaults.adapter = unauthorized
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('logs the user out of the store when the session expired', async () => {
    useUserStore.getState().login(ana, 'expired')

    await expect(progressAPI.getProgress('ana')).rejects.toThrow()

    expect(useUserStore.getState()).toMatchObject({ user: null, isAuthenticated: false })
    expect(localStorage.getItem('access_token')).toBeNull()
    expect(JSON.parse(localStorage.getItem('user-storage')).state.isAuthenticated).toBe(false)
  })

  it('logs out a persisted session whose token is already gone', async () => {
    useUserStore.setState({ user: ana, isAuthenticated: true })

    await expect(progressAPI.getProgress('ana')).rejects.toThrow()

    expect(useUserStore.getState().isAuthenticated).toBe(false)
  })

  it('does not treat a rejected login as an expired session', async () => {
    useUserStore.getState().login(ana, 'valid')

    await expect(authAPI.login({ email: 'a@a.com', password: 'x' })).rejects.toThrow()

    expect(useUserStore.getState().isAuthenticated).toBe(true)
    expect(localStorage.getItem('access_token')).toBe('valid')
  })

  it('ignores a late 401 that belongs to a previous session', async () => {
    let reject401
    api.defaults.adapter = (config) =>
      new Promise((resolve) => {
        reject401 = () => resolve(unauthorized(config))
      })
    useUserStore.getState().login(ana, 'expired')
    const request = progressAPI.getProgress('ana')
    await expect.poll(() => reject401).toBeDefined()

    useUserStore.getState().logout()
    useUserStore.getState().login(bia, 'valid')
    reject401()

    await expect(request).rejects.toThrow()
    expect(useUserStore.getState()).toMatchObject({ user: bia, isAuthenticated: true })
    expect(localStorage.getItem('access_token')).toBe('valid')
  })
})
