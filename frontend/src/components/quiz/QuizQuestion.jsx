import { motion } from 'framer-motion'
import { useQuiz } from '../../hooks/useQuiz'
import { sectionLabel } from '../../lib/constants'
import Badge from '../ui/Badge'

const SUBMIT_ERRORS = {
  network: 'Não foi possível verificar a resposta. Confira sua conexão e responda de novo.',
  limit: 'Muitas respostas em pouco tempo. Espere um minuto e responda de novo.',
}

const optionStyle = ({ isSelected, isCorrect, isWrong, isLocked }) => {
  if (isCorrect) return 'border-thread-green bg-thread-green/10 text-thread-green'
  if (isWrong) return 'border-thread-coral bg-thread-coral/10 text-thread-coral'
  if (isLocked) return 'border-dark-border bg-dark-bg text-gray-500'
  if (isSelected) return 'border-thread-yellow bg-thread-yellow/10 text-white'
  return 'border-dark-border bg-dark-bg text-white hover:border-thread-yellow/40 hover:bg-dark-surface'
}

export default function QuizQuestion() {
  const {
    questions,
    answers,
    results,
    currentQuestion,
    isSubmitting,
    submitError,
    selectAnswer,
    submitAnswer,
    getCurrentFeedback
  } = useQuiz()

  const question = questions[currentQuestion]
  const selectedAnswer = answers[question.id]
  const feedback = getCurrentFeedback()

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-dark-surface border border-dark-border rounded-2xl p-5 sm:p-8"
    >
      {/* Question Header */}
      <div className="flex items-center justify-between mb-6">
        <Badge variant="yellow">
          Pergunta {currentQuestion + 1} de {questions.length}
        </Badge>
        <span className="text-sm text-gray-500">
          {Object.keys(results).length}/{questions.length} respondidas
        </span>
      </div>

      {/* Question Text */}
      <h3 className="text-xl sm:text-2xl font-bold mb-8 text-white">
        {question.question}
      </h3>

      {/* Options */}
      <div className="space-y-3 mb-6">
        {question.options.map((option) => {
          const isSelected = selectedAnswer === option.id
          const isCorrect = feedback?.correct_answer === option.id
          const isWrong = Boolean(feedback) && isSelected && !isCorrect

          return (
            <button
              key={option.id}
              onClick={() => selectAnswer(question.id, option.id)}
              disabled={Boolean(feedback) || isSubmitting}
              aria-pressed={isSelected}
              className={`w-full flex items-center justify-between gap-4 text-left p-4 rounded-xl border-2 transition-colors duration-300 disabled:cursor-not-allowed ${optionStyle({ isSelected, isCorrect, isWrong, isLocked: Boolean(feedback) })}`}
            >
              {option.text}
              {isCorrect && <span className="text-xl" role="img" aria-label="resposta certa">✓</span>}
              {isWrong && <span className="text-xl" role="img" aria-label="sua resposta, errada">✗</span>}
            </button>
          )
        })}
      </div>

      {/* Submit Button */}
      {!feedback && (
        <button
          onClick={submitAnswer}
          disabled={!selectedAnswer || isSubmitting}
          className="w-full py-3 rounded-xl font-semibold transition-colors border bg-thread-yellow/20 text-thread-yellow border-thread-yellow/40 hover:bg-thread-yellow/30 disabled:bg-dark-border disabled:text-gray-500 disabled:border-dark-border disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Verificando...' : 'Responder'}
        </button>
      )}

      {/* Feedback */}
      <div aria-live="polite">
        {submitError && (
          <p className="mt-4 text-sm text-thread-coral">
            {SUBMIT_ERRORS[submitError]}
          </p>
        )}
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-xl border-2 ${feedback.is_correct
              ? 'bg-thread-green/10 border-thread-green'
              : 'bg-thread-coral/10 border-thread-coral'}`}
          >
            <h4 className={`font-bold mb-1 ${feedback.is_correct ? 'text-thread-green' : 'text-thread-coral'}`}>
              {feedback.is_correct ? 'Resposta certa' : 'Ainda não'}
            </h4>
            <p className="text-sm text-gray-200">{feedback.message}</p>
            {!feedback.is_correct && (
              <a href={`#${question.section}`} className="inline-block mt-3 text-sm text-thread-cyan underline underline-offset-4">
                Rever a lição: {sectionLabel(question.section)}
              </a>
            )}
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
