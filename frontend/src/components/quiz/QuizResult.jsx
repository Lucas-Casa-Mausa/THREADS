import { motion } from 'framer-motion'
import { useQuiz } from '../../hooks/useQuiz'
import { sectionLabel } from '../../lib/constants'
import Button from '../ui/Button'

const PASSING = 67 // percent

export default function QuizResult() {
  const { questions, getScore, getSectionsToReview, reset } = useQuiz()
  const score = getScore()
  const percentage = Math.round((score / questions.length) * 100)
  const sections = getSectionsToReview()

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-dark-surface border border-dark-border rounded-2xl p-6 sm:p-10 text-center max-w-2xl mx-auto"
    >
      {/* Score */}
      <h3 className="text-3xl sm:text-4xl font-bold mb-4">
        {percentage === 100 ? 'Você acertou tudo!' : percentage >= PASSING ? 'Muito bem!' : 'Continue praticando'}
      </h3>
      <div className="text-6xl font-bold text-gradient mb-2">
        {score}/{questions.length}
      </div>
      <p className="text-xl text-gray-400 mb-8">
        {percentage}% de acertos
      </p>

      {/* Lessons to Review */}
      {sections.length > 0 && (
        <div className="mb-8">
          <p className="text-gray-400 mb-3">Vale rever estas lições antes de tentar de novo:</p>
          <ul className="flex flex-wrap justify-center gap-3">
            {sections.map((section) => (
              <li key={section}>
                <Button href={`#${section}`} variant="outline" size="sm">{sectionLabel(section)}</Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button variant="primary" size="lg" onClick={reset}>
        ↻ Refazer o quiz
      </Button>
    </motion.div>
  )
}
