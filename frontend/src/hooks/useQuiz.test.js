import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { progressAPI } from '../lib/api'
import { useProgressStore } from '../store/progressStore'
import { useUserStore } from '../store/userStore'
import { correctOf, feedbackFor, mockQuizApi } from '../test/quizApi'
import { useQuiz } from './useQuiz'

const quiz = () => useQuiz.getState()
const current = () => quiz().questions[quiz().currentQuestion].id

// Select and submit an option for the question on screen.
const answer = (optionId = correctOf(current())) => {
  quiz().selectAnswer(current(), optionId)
  return quiz().submitAnswer()
}

describe('useQuiz', () => {
  let api

  beforeEach(async () => {
    localStorage.clear()
    useUserStore.setState({ user: null, token: null, isAuthenticated: false })
    useProgressStore.setState({ completedSections: [] })
    useQuiz.setState(useQuiz.getInitialState())
    api = mockQuizApi()
    vi.spyOn(progressAPI, 'updateProgress').mockResolvedValue({})
    await quiz().load()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('loads the questions from the API', () => {
    expect(quiz().status).toBe('ready')
    expect(quiz().questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3'])
  })

  it.each([
    ['the request fails', () => Promise.reject(new Error('offline'))],
    ['there are no questions', async () => ({ data: [] })],
  ])('reports an error when %s, and can load again', async (_, response) => {
    useQuiz.setState(useQuiz.getInitialState())
    api.getQuestions.mockImplementationOnce(response)
    await quiz().load()
    expect(quiz().status).toBe('error')

    await quiz().load()
    expect(quiz().status).toBe('ready')
  })

  it('uses the feedback of the API, also for guests', async () => {
    await answer('a')
    expect(quiz().getCurrentFeedback()).toEqual(feedbackFor({ question_id: 'q1', selected: 'a' }).data)
  })

  it('counts each question at most once', async () => {
    await answer()
    quiz().nextQuestion()
    await answer()
    quiz().previousQuestion()
    await quiz().submitAnswer()

    expect(quiz().getScore()).toBe(2)
    expect(api.submitAnswer).toHaveBeenCalledTimes(2)
  })

  it('sends an answer once even if submit is clicked twice', async () => {
    quiz().selectAnswer('q1', 'b')
    await Promise.all([quiz().submitAnswer(), quiz().submitAnswer()])
    expect(api.submitAnswer).toHaveBeenCalledTimes(1)
  })

  it('does not let the answer change while it is being checked', async () => {
    quiz().selectAnswer('q1', 'a')
    const pending = quiz().submitAnswer()
    quiz().selectAnswer('q1', 'b')
    await pending
    expect(quiz().answers.q1).toBe('a')
  })

  it('does not let a submitted answer be changed', async () => {
    await answer('a')
    quiz().selectAnswer('q1', 'b')
    expect(quiz().answers.q1).toBe('a')
  })

  it('keeps the answer and lets the user retry when the check fails', async () => {
    api.submitAnswer.mockRejectedValueOnce(new Error('offline'))
    await answer()
    expect(quiz().submitError).toBe('network')
    expect(quiz().isSubmitted()).toBe(false)

    await quiz().submitAnswer()
    expect(quiz().submitError).toBe(null)
    expect(quiz().getScore()).toBe(1)
  })

  it('tells the rate limit apart from a connection problem', async () => {
    api.submitAnswer.mockRejectedValueOnce({ response: { status: 429 } })
    await answer()
    expect(quiz().submitError).toBe('limit')
  })

  it('checks the answer as a guest when the session has expired', async () => {
    api.submitAnswer.mockRejectedValueOnce({ response: { status: 401 } })
    await answer()
    expect(api.submitAnswer).toHaveBeenCalledTimes(2)
    expect(quiz().getScore()).toBe(1)
  })

  it('ignores a check that ends after the quiz was restarted', async () => {
    const pending = answer()
    quiz().reset()
    await pending
    expect(quiz().getScore()).toBe(0)
    expect(quiz().isSubmitted()).toBe(false)
  })

  it('keeps the questions when the quiz is restarted', async () => {
    await answer()
    quiz().reset()
    expect(quiz().questions).toHaveLength(3)
    expect(quiz().answers).toEqual({})
  })

  it('lists each lesson to review once', async () => {
    await answer()
    quiz().nextQuestion()
    await answer('a')
    quiz().nextQuestion()
    await answer('b')
    expect(quiz().getSectionsToReview()).toEqual(['race'])
  })

  it('marks the quiz section complete only at the end', async () => {
    for (let i = 0; i < 3; i++) {
      expect(useProgressStore.getState().completedSections).toEqual([])
      await answer('d')
      quiz().nextQuestion()
    }
    expect(quiz().isComplete).toBe(true)
    expect(useProgressStore.getState().completedSections).toEqual(['quiz'])
  })

  describe('when the account changes', () => {
    const ana = { id: 'ana' }
    const bia = { id: 'bia' }
    const { login, logout, expireSession } = useUserStore.getState()
    const answered = () => Object.keys(quiz().results).length

    it('keeps the answers of a guest who logs in', async () => {
      await answer()
      login(ana, 't1')
      expect(answered()).toBe(1)
    })

    it('starts over on logout, keeping the questions', async () => {
      login(ana, 't1')
      await answer()
      logout()
      expect(answered()).toBe(0)
      expect(quiz().status).toBe('ready')
    })

    it('starts over when another account logs in', async () => {
      login(ana, 't1')
      await answer()
      login(bia, 't2')
      expect(answered()).toBe(0)
    })

    it('keeps the answers when the session expires, unless someone else logs in', async () => {
      login(ana, 't1')
      await answer()
      expireSession()
      login(ana, 't2')
      expect(answered()).toBe(1)

      expireSession()
      login(bia, 't3')
      expect(answered()).toBe(0)
    })
  })
})
