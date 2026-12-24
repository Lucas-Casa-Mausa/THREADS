import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { progressAPI } from '../lib/api'
import { useUserStore } from './userStore'

// Fire-and-forget: a failed section is sent again by the next hydrate.
const syncSection = (section) =>
  progressAPI
    .updateProgress({ section, completed: true })
    .catch((err) => console.warn('Progress sync failed:', err))

let lastHydrate = 0

export const useProgressStore = create(
  persist(
    (set, get) => ({
      completedSections: [],

      markComplete: (section) => {
        const current = get().completedSections
        if (current.includes(section)) return
        set({ completedSections: [...current, section] })

        // Sync to backend when authenticated.
        const { isAuthenticated } = useUserStore.getState()
        if (isAuthenticated) syncSection(section)
      },

      isComplete: (section) => get().completedSections.includes(section),

      getProgress: () => {
        const completed = get().completedSections.length
        const total = 5 // hero, timeline, race, code, quiz
        return (completed / total) * 100
      },

      reset: () => set({ completedSections: [] }),

      // Merge local progress with the backend, both ways (called after login).
      hydrateFromBackend: async () => {
        const { isAuthenticated, user } = useUserStore.getState()
        if (!isAuthenticated || !user?.id) return
        const hydrate = ++lastHydrate
        // Sections completed while we wait are sent by markComplete itself.
        const local = get().completedSections
        try {
          const { data } = await progressAPI.getProgress(user.id)
          // Drop the response if the session ended, changed hands or was
          // hydrated again in the meantime.
          if (hydrate !== lastHydrate || useUserStore.getState().user?.id !== user.id) return
          const remote = data.filter((p) => p.completed).map((p) => p.section)
          // Merge: local + remote, dedupe.
          const merged = Array.from(new Set([...get().completedSections, ...remote]))
          set({ completedSections: merged })
          local.filter((section) => !remote.includes(section)).forEach(syncSection)
        } catch (err) {
          console.warn('Progress hydrate failed:', err)
        }
      },
    }),
    { name: 'progress-storage' }
  )
)

// Progress belongs to the account: drop it when the session ends, so the next
// user of this browser doesn't inherit it. Anonymous progress survives a login.
useUserStore.subscribe((state, prev) => {
  const loggedOut = prev.isAuthenticated && !state.isAuthenticated
  const switchedAccount = prev.user?.id && state.user?.id && prev.user.id !== state.user.id
  if (loggedOut || switchedAccount) useProgressStore.getState().reset()
})
