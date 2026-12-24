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
      // Changes when someone else may be at the browser, so that what the previous
      // person was doing on the page can be dropped
      visit: 0,

      setUser: (user) => set({ user, isAuthenticated: true }),
      
      setToken: (token) => {
        localStorage.setItem('access_token', token)
        set({ token })
      },
      
      login: (user, token) => {
        localStorage.setItem('access_token', token)
        set((state) => {
          const previousId = state.user?.id ?? state.expiredUserId
          const isSomeoneElse = previousId && previousId !== user.id
          return {
            user,
            token,
            isAuthenticated: true,
            expiredUserId: null,
            visit: isSomeoneElse ? state.visit + 1 : state.visit,
          }
        })
      },
      
      logout: () => {
        localStorage.removeItem('access_token')
        set((state) => ({
          user: null,
          token: null,
          isAuthenticated: false,
          expiredUserId: null,
          visit: state.visit + 1,
        }))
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
        // The other tabs read it from here, to start over too
        visit: state.visit,
      }),
    }
  )
)
