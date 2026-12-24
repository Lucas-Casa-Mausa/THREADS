import { useEffect } from 'react'

const READER_MOVED = ['wheel', 'touchmove', 'pointerdown', 'keydown']

// Opens the page at the #section of a direct link: the browser looks for it before
// React has rendered it. On reload and back, it restores the scroll by itself.
export function useOpenAtHash() {
  useEffect(() => {
    const navigation = performance.getEntriesByType?.('navigation')[0]
    if (navigation && navigation.type !== 'navigate') return
    const target = document.getElementById(window.location.hash.slice(1))
    if (!target) return

    const align = () => target.scrollIntoView({ behavior: 'instant' })
    align()

    // The web fonts change the height of the text above the section, so align it
    // again when they arrive, unless the reader is already going somewhere.
    const stop = new AbortController()
    READER_MOVED.forEach((type) =>
      window.addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true }))
    document.fonts?.ready.then(() => {
      if (!stop.signal.aborted) align()
      stop.abort()
    })
    return () => stop.abort()
  }, [])
}
