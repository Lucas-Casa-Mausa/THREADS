import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import CodeBlock from './CodeBlock'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { useProgressStore } from '../../store/progressStore'
import { APPROACHES, WORK, buildExample } from '../../lib/codeExamples'

const formatSeconds = (s) => `${s.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} s`

export default function SplitTerminal() {
  const [work, setWork] = useState('io')
  const [approach, setApproach] = useState('sequential')
  const markComplete = useProgressStore((s) => s.markComplete)
  const opened = useRef(new Set([approach]))

  const example = buildExample(work, approach)
  const slowest = Math.max(...Object.values(APPROACHES).map((a) => a[work].seconds))

  const openApproach = (id) => {
    setApproach(id)
    opened.current.add(id)
    if (opened.current.size === Object.keys(APPROACHES).length) markComplete('code')
  }

  return (
    <section id="code" className="min-h-screen py-20 px-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div 
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="cyan" className="mb-4">Exemplos em Python</Badge>
          <h2 className="text-5xl font-bold mb-4">
            Veja na <span className="text-gradient">Prática</span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Quatro formas de rodar as mesmas três tarefas. Troque a espera por cálculo e veja quais deixam de ajudar.
          </p>
        </motion.div>

        {/* Work Selector */}
        <div role="group" aria-label="Tipo de trabalho" className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-4">
          {Object.entries(WORK).map(([id, { label, hint }]) => (
            <Button
              key={id}
              size="sm"
              variant={work === id ? 'secondary' : 'ghost'}
              aria-pressed={work === id}
              onClick={() => setWork(id)}
            >
              {label} <span className="text-gray-500">({hint})</span>
            </Button>
          ))}
        </div>

        {/* Approach Selector */}
        <div role="group" aria-label="Forma de execução" className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mb-8">
          {Object.entries(APPROACHES).map(([id, { label }]) => (
            <Button
              key={id}
              className="max-sm:px-3 max-sm:text-sm"
              variant={approach === id ? 'primary' : 'outline'}
              aria-pressed={approach === id}
              onClick={() => openApproach(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        {/* Split Terminal */}
        <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6 mb-6">
          {/* Left Pane - Code */}
          <div className="min-w-0 bg-dark-surface border border-dark-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-dark-border text-sm font-mono text-gray-400">
              {example.file}
            </div>
            <div className="p-4">
              <CodeBlock code={example.code} language="python" />
            </div>
          </div>

          {/* Right Pane - Output */}
          <div className="min-w-0 bg-dark-surface border border-dark-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-dark-border flex items-center justify-between">
              <span className="text-sm font-mono text-gray-400">Terminal</span>
              <Badge>Saída de exemplo</Badge>
            </div>
            <div key={`${work}:${approach}`} className="p-6 font-mono text-sm space-y-1">
              {[`$ python ${example.file}`, ...example.output].map((line, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={
                    line.startsWith('$')
                      ? 'text-thread-cyan'
                      : line.startsWith('Total')
                      ? 'text-thread-yellow'
                      : 'text-gray-400'
                  }
                >
                  {line}
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Comparison */}
        <div className="bg-dark-bg border border-dark-border rounded-xl p-5 sm:p-8">
          <h3 className="font-bold mb-4">Tempo total medido: {WORK[work].label.toLowerCase()}</h3>
          <div className="space-y-3">
            {Object.entries(APPROACHES).map(([id, { label, [work]: { seconds } }]) => (
              <div key={id} className="grid grid-cols-[6rem_1fr_3.5rem] items-center gap-x-3 text-sm">
                <span className={approach === id ? 'text-thread-cyan' : 'text-gray-400'}>{label}</span>
                <div className="h-2 rounded-full bg-dark-surface overflow-hidden">
                  <div
                    className="h-full bg-thread-yellow transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${(seconds / slowest) * 100}%` }}
                  />
                </div>
                <span className="font-mono text-gray-400 text-right">{formatSeconds(seconds)}</span>
              </div>
            ))}
          </div>
          <p aria-live="polite" className="mt-6 text-gray-300">{example.insight}</p>
          <p className="mt-4 text-sm text-gray-500">
            Medido com Python 3.14 em um computador de 12 núcleos. No seu, os números vão variar.
          </p>
        </div>
      </div>
    </section>
  )
}
