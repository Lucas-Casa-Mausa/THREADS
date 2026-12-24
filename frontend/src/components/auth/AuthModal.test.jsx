import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { useUserStore } from '../../store/userStore'
import AuthModal from './AuthModal'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const ana = { id: 'ana', username: 'ana' }

describe('AuthModal', () => {
  const originalAdapter = api.defaults.adapter
  let routes
  let requests
  let container
  let root
  let onClose

  const open = (mode) =>
    act(async () =>
      root.render(<AuthModal open mode={mode} onClose={onClose} onSwitchMode={() => {}} />)
    )

  const fill = (id, value) => {
    const input = container.querySelector(id)
    // React tracks the value on the instance, so go through the native setter.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  const submit = async (fields) => {
    await act(async () => Object.entries(fields).forEach(([id, value]) => fill(id, value)))
    await act(async () => container.querySelector('button[type=submit]').click())
    await expect.poll(() => container.querySelector('button[type=submit]').disabled).toBe(false)
  }

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState({ user: null, token: null, isAuthenticated: false })
    requests = []
    api.defaults.adapter = async (config) => {
      requests.push(config)
      const [status, data] = routes[config.url]
      const response = { status, data, headers: {}, config }
      if (status < 400) return response
      throw new AxiosError(`HTTP ${status}`, 'ERR_BAD_REQUEST', config, null, response)
    }
    onClose = vi.fn()
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    api.defaults.adapter = originalAdapter
  })

  it('stays open with an error in Portuguese when the password is wrong', async () => {
    routes = { '/api/auth/login': [401, { detail: 'Incorrect email or password' }] }
    await open('login')

    await submit({ '#auth-email': 'ana@example.com', '#auth-password': 'wrong' })

    expect(container.textContent).toContain('E-mail ou senha incorretos.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows in Portuguese that the e-mail is already registered', async () => {
    routes = { '/api/auth/register': [400, { detail: 'Email already registered' }] }
    await open('register')

    await submit({
      '#auth-email': 'ana@example.com',
      '#auth-username': 'ana',
      '#auth-password': 'Senha123',
    })

    expect(container.textContent).toContain('Este e-mail já está cadastrado.')
  })

  it('leaves no token behind when /me fails after the login', async () => {
    routes = {
      '/api/auth/login': [200, { access_token: 't1' }],
      '/api/auth/me': [500, {}],
    }
    await open('login')

    await submit({ '#auth-email': 'ana@example.com', '#auth-password': 'Senha123' })

    expect(localStorage.getItem('access_token')).toBeNull()
    expect(useUserStore.getState().isAuthenticated).toBe(false)
    expect(container.textContent).toContain('Erro inesperado.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('logs in with the user returned by /me', async () => {
    routes = {
      '/api/auth/login': [200, { access_token: 't1' }],
      '/api/auth/me': [200, ana],
    }
    await open('login')

    await submit({ '#auth-email': 'ana@example.com', '#auth-password': 'Senha123' })

    expect(requests.at(-1).headers.Authorization).toBe('Bearer t1')
    expect(useUserStore.getState()).toMatchObject({ user: ana, isAuthenticated: true })
    expect(localStorage.getItem('access_token')).toBe('t1')
    expect(onClose).toHaveBeenCalled()
  })
})
