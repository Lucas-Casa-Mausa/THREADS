import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useUserStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      // Whose session expired: probably still the person at the browser
      expiredUserId: null,

      setUser: (user) => set({ user, isAuthenticated: true }),
      
      setToken: (token) => {
        localStorage.setItem('access_token', token)
        set({ token })
      },
      
      login: (user, token) => {
        localStorage.setItem('access_token', token)
        set({ user, token, isAuthenticated: true, expiredUserId: null })
      },
      
      logout: () => {
        localStorage.removeItem('access_token')
        set({ user: null, token: null, isAuthenticated: false, expiredUserId: null })
      },

      expireSession: () => {
        localStorage.removeItem('access_token')
        set((state) => ({
          user: null,
          token: null,
          isAuthenticated: false,
          expiredUserId: state.user?.id ?? state.expiredUserId,
        }))
      },
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        expiredUserId: state.expiredUserId,
      }),
    }
  )
)
