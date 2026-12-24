import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { quizAPI, progressAPI } from '../lib/api'
import { useProgressStore } from '../store/progressStore'
import { useUserStore } from '../store/userStore'
import { useQuiz } from './useQuiz'

const quiz = () => useQuiz.getState()
const correctOf = (index) => quiz().questions[index].correct

// Select and submit an option for the question on screen.
const answer = (optionId) => {
  const { questions, currentQuestion } = quiz()
  quiz().selectAnswer(questions[currentQuestion].id, optionId)
  quiz().submitAnswer()
}

describe('useQuiz', () => {
  let submit

  beforeEach(() => {
    localStorage.clear()
    useUserStore.setState({ user: null, token: null, isAuthenticated: false })
    useProgressStore.setState({ completedSections: [] })
    quiz().reset()
    submit = vi.spyOn(quizAPI, 'submitAnswer').mockResolvedValue({})
    vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('counts each question at most once', () => {
    answer(correctOf(0))
    quiz().nextQuestion()
    answer(correctOf(1))
    quiz().previousQuestion()
    quiz().submitAnswer()
    quiz().submitAnswer()

    expect(quiz().getScore()).toBe(2)
  })

  it('does not count an answer that was only selected', () => {
    quiz().selectAnswer(quiz().questions[0].id, correctOf(0))

    expect(quiz().getScore()).toBe(0)
  })

  it('does not let a submitted answer be changed', () => {
    answer('a')
    answer(correctOf(0))

    expect(quiz().answers[quiz().questions[0].id]).toBe('a')
    expect(quiz().getScore()).toBe(0)
  })

  it('shows a submitted question as answered when going back', () => {
    answer(correctOf(0))
    quiz().nextQuestion()
    expect(quiz().isSubmitted()).toBe(false)

    answer(correctOf(1))
    quiz().previousQuestion()
    expect(quiz().isSubmitted()).toBe(true)
    expect(quiz().getCurrentFeedback().isCorrect).toBe(true)

    quiz().nextQuestion()
    expect(quiz().currentQuestion).toBe(1)
    expect(quiz().isSubmitted()).toBe(true)
  })

  it('sends each question once per attempt', () => {
    useUserStore.getState().login({ id: 'ana' }, 't1')
    answer(correctOf(0))
    quiz().submitAnswer()
    expect(submit).toHaveBeenCalledTimes(1)

    quiz().reset()
    answer('a')
    expect(submit).toHaveBeenCalledTimes(2)
    expect(submit).toHaveBeenLastCalledWith({ question_id: 'q1', selected: 'a' })
  })

  it('marks the quiz section complete only at the end', () => {
    answer('a')
    quiz().nextQuestion()
    answer('a')
    quiz().nextQuestion()
    answer('a')
    expect(useProgressStore.getState().completedSections).toEqual([])

    quiz().nextQuestion()
    expect(quiz().isComplete).toBe(true)
    expect(useProgressStore.getState().completedSections).toEqual(['quiz'])
  })
})
