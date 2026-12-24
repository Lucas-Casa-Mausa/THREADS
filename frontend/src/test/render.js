import { act } from 'react'
import { createRoot } from 'react-dom/client'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
// jsdom has no IntersectionObserver; framer-motion needs one for whileInView.
globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

export async function render(element) {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  await act(async () => root.render(element))

  const button = (text) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text))

  return {
    container,
    button,
    text: () => container.textContent,
    click: (text) => act(async () => button(text).click()),
    unmount: async () => {
      await act(async () => root.unmount())
      container.remove()
    },
  }
}
