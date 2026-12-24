import { vi } from 'vitest'
import { quizAPI } from '../lib/api'

const OPTIONS = ['a', 'b', 'c', 'd']
const CORRECT = { q1: 'b', q2: 'c', q3: 'a' }
const SECTION = { q1: 'timeline', q2: 'race', q3: 'race' }

export const correctOf = (questionId) => CORRECT[questionId]

// Same shapes as the backend: questions never include the right answer.
export const questions = Object.keys(CORRECT).map((id) => ({
  id,
  section: SECTION[id],
  question: `Pergunta ${id}`,
  options: OPTIONS.map((o) => ({ id: o, text: `Opção ${id}-${o}` })),
}))

export const feedbackFor = ({ question_id, selected }) => {
  const is_correct = selected === CORRECT[question_id]
  return {
    data: {
      is_correct,
      message: `Explicação ${question_id}`,
      correct_answer: CORRECT[question_id],
      score: Number(is_correct),
    },
  }
}

export const mockQuizApi = () => ({
  getQuestions: vi.spyOn(quizAPI, 'getQuestions').mockImplementation(async () => ({ data: questions })),
  submitAnswer: vi.spyOn(quizAPI, 'submitAnswer').mockImplementation(async (body) => feedbackFor(body)),
})
