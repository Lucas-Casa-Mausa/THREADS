import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useQuiz } from '../../hooks/useQuiz'
import QuizQuestion from './QuizQuestion'
import QuizResult from './QuizResult'
import Button from '../ui/Button'
import Badge from '../ui/Badge'

function QuizContent() {
  const {
    currentQuestion,
    questions,
    isComplete,
    nextQuestion,
    previousQuestion,
    isSubmitted,
    getProgress
  } = useQuiz()

  if (isComplete) return <QuizResult />

  return (
    <>
      {/* Progress Bar */}
      <div className="h-2 mb-8 bg-dark-bg rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-thread-cyan via-thread-green to-thread-yellow"
          initial={false}
          animate={{ width: `${getProgress()}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </div>

      <QuizQuestion />

      {/* Navigation */}
      {isSubmitted() && (
        <div className="flex items-center justify-between mt-6">
          <Button variant="outline" onClick={previousQuestion} disabled={currentQuestion === 0}>
            ← Anterior
          </Button>
          <Button variant="primary" onClick={nextQuestion}>
            {currentQuestion < questions.length - 1 ? 'Próxima →' : 'Ver resultado'}
          </Button>
        </div>
      )}
    </>
  )
}

export default function QuizSection() {
  const status = useQuiz((s) => s.status)
  const load = useQuiz((s) => s.load)

  useEffect(() => {
    if (status === 'idle') load()
  }, [status, load])

  return (
    <section id="quiz" className="min-h-screen py-20 px-6 bg-dark-surface/30">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div 
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="yellow" className="mb-4">Teste o que aprendeu</Badge>
          <h2 className="text-5xl font-bold mb-4">
            Desafio <span className="text-gradient">Final</span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Tente prever o que acontece em cada caso. Se errar, a explicação leva você de volta à lição.
          </p>
        </motion.div>

        {status === 'ready' && <QuizContent />}
        {status === 'error' && (
          <div role="alert" className="text-center bg-dark-surface border border-dark-border rounded-2xl p-8">
            <p className="text-gray-300 mb-6">Não foi possível carregar as perguntas.</p>
            <Button onClick={load}>Tentar de novo</Button>
          </div>
        )}
        {(status === 'idle' || status === 'loading') && (
          <p role="status" className="text-center text-gray-400">Carregando as perguntas...</p>
        )}
      </div>
    </section>
  )
}
