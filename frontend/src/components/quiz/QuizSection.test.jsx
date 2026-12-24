import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useQuiz } from '../../hooks/useQuiz'
import QuizSection from './QuizSection'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
// jsdom has no IntersectionObserver; framer-motion needs one for whileInView.
globalThis.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('QuizSection', () => {
  let container
  let root

  const button = (text) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text))
  const click = (text) => act(async () => button(text).click())
  const answer = async (index) => {
    const { options, correct } = useQuiz.getState().questions[index]
    await click(options.find((o) => o.id === correct).text)
    await click('Submit Answer')
  }

  beforeEach(async () => {
    localStorage.clear()
    useQuiz.getState().reset()
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    await act(async () => root.render(<QuizSection />))
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it('shows the feedback again after going back, and lets the user move on', async () => {
    const [first] = useQuiz.getState().questions
    await answer(0)
    await click('Next Question')
    await answer(1)
    await click('Previous')

    expect(container.textContent).toContain('Question 1 of 3')
    expect(container.textContent).toContain(first.feedback.correct)
    expect(button('Submit Answer')).toBeUndefined()
    expect(button(first.options[0].text).disabled).toBe(true)

    await click('Next Question')
    expect(container.textContent).toContain('Question 2 of 3')
  })

  it('shows the final score, without share buttons', async () => {
    await answer(0)
    await click('Next Question')
    await answer(1)
    await click('Next Question')
    await answer(2)
    await click('See Results')

    await expect.poll(() => container.textContent).toContain('100% Correct')
    expect(container.textContent).not.toContain('Share your result')
  })
})
