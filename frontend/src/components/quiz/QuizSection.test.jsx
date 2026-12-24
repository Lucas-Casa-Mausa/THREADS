import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import { correctOf, mockQuizApi } from '../../test/quizApi'
import { useQuiz } from '../../hooks/useQuiz'
import QuizSection from './QuizSection'

describe('QuizSection', () => {
  let api
  let view

  const answer = async (id, option = correctOf(id)) => {
    await view.click(`Opção ${id}-${option}`)
    await view.click('Responder')
  }

  beforeEach(() => {
    localStorage.clear()
    useQuiz.setState(useQuiz.getInitialState())
    api = mockQuizApi()
  })

  afterEach(async () => {
    await view.unmount()
    vi.restoreAllMocks()
  })

  it('shows the feedback again after going back, and lets the user move on', async () => {
    view = await render(<QuizSection />)
    await answer('q1')
    await view.click('Próxima')
    await answer('q2')
    await view.click('Anterior')

    expect(view.text()).toContain('Pergunta 1 de 3')
    expect(view.text()).toContain('Explicação q1')
    expect(view.button('Responder')).toBeUndefined()
    expect(view.button('Opção q1-a').disabled).toBe(true)

    await view.click('Próxima')
    expect(view.text()).toContain('Pergunta 2 de 3')
  })

  it('links a wrong answer to the lesson that explains it', async () => {
    view = await render(<QuizSection />)
    await answer('q1', 'a')
    const link = view.container.querySelector('a[href="#timeline"]')
    expect(link.textContent).toContain('Linha do tempo')
  })

  it('shows the score and the lessons to review at the end', async () => {
    view = await render(<QuizSection />)
    await answer('q1')
    await view.click('Próxima')
    await answer('q2', 'a')
    await view.click('Próxima')
    await answer('q3', 'b')
    await view.click('Ver resultado')

    await expect.poll(() => view.text()).toContain('33% de acertos')
    expect(view.container.querySelectorAll('a[href="#race"]')).toHaveLength(1)
    expect(view.container.querySelector('a[href="#timeline"]')).toBe(null)
  })

  it('offers to try again when the questions cannot be loaded', async () => {
    api.getQuestions.mockRejectedValueOnce(new Error('offline'))
    view = await render(<QuizSection />)
    expect(view.text()).toContain('Não foi possível carregar')

    await view.click('Tentar de novo')
    expect(view.text()).toContain('Pergunta 1 de 3')
  })

  it('says so when an answer could not be checked', async () => {
    api.submitAnswer.mockRejectedValueOnce(new Error('offline'))
    view = await render(<QuizSection />)
    await answer('q1')
    expect(view.text()).toContain('Não foi possível verificar')

    await view.click('Responder')
    expect(view.text()).toContain('Explicação q1')
  })

  it('does not blame the connection when there were too many answers', async () => {
    api.submitAnswer.mockRejectedValueOnce({ response: { status: 429 } })
    view = await render(<QuizSection />)
    await answer('q1')
    expect(view.text()).toContain('Muitas respostas em pouco tempo')
    expect(view.text()).not.toContain('conexão')
  })
})
