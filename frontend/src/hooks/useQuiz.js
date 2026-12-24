import { create } from 'zustand'
import { quizAPI } from '../lib/api'
import { useProgressStore } from '../store/progressStore'
import { useUserStore } from '../store/userStore'

const newAttempt = {
  answers: {},
  results: {}, // question id -> feedback from the API; an entry means it was submitted
  currentQuestion: 0,
  isComplete: false,
  isSubmitting: false,
  submitError: null, // 'network' | 'limit'
}

// The API knows the right answers, so guests ask it too: it only stores the
// result of who is logged in.
const checkAnswer = async (payload) => {
  try {
    return await quizAPI.submitAnswer(payload)
  } catch (err) {
    // The session expired and the 401 already ended it: go on as a guest.
    if (err.response?.status !== 401) throw err
    return quizAPI.submitAnswer(payload)
  }
}

export const useQuiz = create((set, get) => ({
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  questions: [],
  attempt: 0,
  ...newAttempt,

  load: async () => {
    if (get().status === 'loading') return
    set({ status: 'loading' })
    try {
      const { data } = await quizAPI.getQuestions()
      set({ questions: data, status: data.length ? 'ready' : 'error' })
    } catch (err) {
      console.warn('Quiz load failed:', err)
      set({ status: 'error' })
    }
  },

  selectAnswer: (questionId, optionId) => {
    if (get().results[questionId] || get().isSubmitting) return
    set(state => ({
      answers: { ...state.answers, [questionId]: optionId }
    }))
  },

  submitAnswer: async () => {
    const { questions, answers, results, currentQuestion, isSubmitting, attempt } = get()
    const { id } = questions[currentQuestion]
    if (!answers[id] || results[id] || isSubmitting) return

    set({ isSubmitting: true, submitError: null })
    let outcome
    try {
      const { data } = await checkAnswer({ question_id: id, selected: answers[id] })
      outcome = { results: { ...results, [id]: data } }
    } catch (err) {
      console.warn('Quiz check failed:', err)
      outcome = { submitError: err.response?.status === 429 ? 'limit' : 'network' }
    }
    // The quiz may have been restarted while we waited
    if (get().attempt === attempt) set({ isSubmitting: false, ...outcome })
  },

  nextQuestion: () => {
    const { currentQuestion, questions } = get()
    
    if (currentQuestion < questions.length - 1) {
      set({ currentQuestion: currentQuestion + 1 })
    } else {
      set({ isComplete: true })
      useProgressStore.getState().markComplete('quiz')
    }
  },

  previousQuestion: () => {
    set(state => ({
      currentQuestion: Math.max(0, state.currentQuestion - 1)
    }))
  },

  reset: () => set(state => ({ ...newAttempt, attempt: state.attempt + 1 })),

  // Whether the question on screen was submitted, so its feedback is shown.
  isSubmitted: () => Boolean(get().getCurrentFeedback()),

  getCurrentFeedback: () => {
    const { questions, results, currentQuestion } = get()
    return results[questions[currentQuestion].id] ?? null
  },

  getScore: () => Object.values(get().results).filter(r => r.is_correct).length,

  getProgress: () => {
    const { results, questions } = get()
    return Object.keys(results).length / questions.length * 100
  },

  // Lessons of the questions answered wrong, in quiz order
  getSectionsToReview: () => {
    const { questions, results } = get()
    const wrong = questions.filter(q => results[q.id] && !results[q.id].is_correct)
    return [...new Set(wrong.map(q => q.section))]
  }
}))

useUserStore.subscribe((state, prev) => {
  if (state.visit !== prev.visit) useQuiz.getState().reset()
})
