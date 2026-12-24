import { motion } from 'framer-motion'
import CodeBlock from '../code/CodeBlock'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { THREADS } from '../../lib/race'

const INDENT = ['pl-3', 'pl-7', 'pl-11']

// One thread: its program, where it stopped, and the button that moves it.
export function ThreadCard({ id, lines, pc, blocked, canStep, onStep, children }) {
  return (
    <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold whitespace-nowrap">Thread {id}</h3>
        {blocked && <Badge variant="coral">Bloqueada</Badge>}
        {pc === lines.length && <Badge variant="green">Terminou</Badge>}
      </div>
      <ol className="font-mono text-sm mb-4">
        {lines.map(({ text, indent }, i) => (
          <li
            key={text}
            aria-current={i === pc ? 'step' : undefined}
            className={`py-1 pr-2 border-l-2 whitespace-nowrap ${INDENT[indent]} ${
              i === pc
                ? 'border-thread-cyan bg-thread-cyan/10 text-white'
                : `border-transparent ${i < pc ? 'text-gray-600' : 'text-gray-400'}`
            }`}
          >
            {text}
          </li>
        ))}
      </ol>
      <div className="font-mono text-sm text-gray-400 mb-4 mt-auto">{children}</div>
      <Button onClick={() => onStep(id)} disabled={!canStep}>Avançar {id}</Button>
    </div>
  )
}

// What both threads can see, between them (above them on small screens)
export function SharedMemory({ children }) {
  return (
    <div className="max-md:-order-1 bg-dark-surface border border-dark-border rounded-2xl p-5 text-center flex flex-col justify-center">
      <p className="text-sm text-gray-400">Memória compartilhada</p>
      {children}
    </div>
  )
}

// Layout of a lesson where the learner is the scheduler: break the program, then
// try to break the fixed version. The children are the threads and what they share.
export default function Lab({
  id, title, intro, goals, modesLabel, modes, mode, onStart, children,
  log, logText, result, randomRuns, onRandomRuns, programNote, program,
}) {
  return (
    <section id={id} className="min-h-screen py-20 px-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="coral" className="mb-4">Mão na massa</Badge>
          <h2 className="text-5xl font-bold mb-4">{title}</h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">{intro}</p>
        </motion.div>

        {/* Goals */}
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 mb-8 text-sm">
          {goals.map(([done, label]) => (
            <li key={label} className={done ? 'text-thread-green' : 'text-gray-400'}>
              <span aria-hidden="true">{done ? '✓' : '○'}</span> {label}
              {done && <span className="sr-only"> (concluído)</span>}
            </li>
          ))}
        </ul>

        {/* Mode Selector */}
        <div role="group" aria-label={modesLabel} className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-8">
          {modes.map(([value, label]) => (
            <Button
              key={label}
              variant={mode === value ? 'primary' : 'outline'}
              aria-pressed={mode === value}
              onClick={() => onStart(value)}
            >
              {label}
            </Button>
          ))}
        </div>

        {/* Threads and Shared Memory */}
        <div className="grid md:grid-cols-[1fr_12rem_1fr] gap-4 mb-4">{children}</div>

        {/* History and Result */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="text-sm text-gray-400">O que aconteceu, em ordem</h3>
            <Button size="sm" variant="outline" onClick={() => onStart(mode)} disabled={!log.length}>
              ↻ Recomeçar
            </Button>
          </div>
          <ol className="flex flex-wrap items-start gap-2 min-h-8 text-xs font-mono">
            {log.map((entry, i) => (
              <li
                key={i}
                className={`px-2 py-1 rounded border ${
                  entry.op === 'blocked'
                    ? 'border-thread-coral/40 text-thread-coral'
                    : entry.id === THREADS[0]
                    ? 'border-thread-cyan/40 text-thread-cyan'
                    : 'border-thread-green/40 text-thread-green'
                }`}
              >
                {entry.id} {logText(entry)}
              </li>
            ))}
          </ol>
          <div aria-live="polite">
            {result && (
              <div className={`mt-4 p-4 rounded-xl border ${result.good ? 'border-thread-green/40 bg-thread-green/10' : 'border-thread-coral/40 bg-thread-coral/10'}`}>
                <p className={`font-bold mb-1 ${result.good ? 'text-thread-green' : 'text-thread-coral'}`}>{result.title}</p>
                <p className="text-sm text-gray-300">{result.text}</p>
              </div>
            )}
          </div>
        </div>

        {/* Random Scheduling */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 mb-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <Button variant="secondary" className="shrink-0" onClick={onRandomRuns}>Rodar 1.000 ordens aleatórias</Button>
          <p aria-live="polite" className="text-sm text-gray-400">{randomRuns}</p>
        </div>

        {/* Runnable Program */}
        <div className="bg-dark-surface border border-dark-border rounded-2xl p-5">
          <h3 className="font-bold mb-1">Rode no seu computador</h3>
          <p className="text-sm text-gray-400 mb-4">{programNote}</p>
          <CodeBlock code={program} language="python" />
        </div>
      </div>
    </section>
  )
}
