import { useState } from 'react'
import { motion } from 'framer-motion'
import CodeBlock from '../code/CodeBlock'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { useProgressStore } from '../../store/progressStore'
import { EXPECTED, THREADS, canStep, createRace, isDone, programFor, runRandom, step } from '../../lib/race'

const RANDOM_RUNS = 1000

const LINES = {
  acquire: 'with lock:',
  read: 'value = counter',
  add: 'value = value + 1',
  write: 'counter = value',
  release: '# sai do bloco',
}

const LOG_TEXT = {
  acquire: 'pega o lock',
  read: 'lê',
  add: 'soma 1',
  write: 'grava',
  release: 'libera o lock',
  blocked: 'fica bloqueada',
}

const program = (locked) => `import threading
import time

counter = 0
${locked ? 'lock = threading.Lock()\n' : ''}
def add():
    global counter
    for _ in range(1000):
${locked
    ? `        with lock:
            value = counter      # lê
            time.sleep(0)        # as outras rodam, mas não entram
            counter = value + 1  # grava`
    : `        value = counter      # lê
        time.sleep(0)        # deixa a outra thread rodar
        counter = value + 1  # grava`}

threads = [threading.Thread(target=add) for _ in range(2)]
for t in threads:
    t.start()
for t in threads:
    t.join()

print(f"Esperado: 2000, obtido: {counter}")`

function outcome({ locked, counter }) {
  if (counter !== EXPECTED) {
    return {
      good: false,
      title: 'Incremento perdido',
      text: `Foram dois incrementos, mas o contador marca ${counter}. As duas threads leram o mesmo valor, então a segunda gravação apagou a primeira. Nenhum erro, nenhum aviso, só um número errado.`,
    }
  }
  return locked
    ? { good: true, title: 'Certo, em qualquer ordem', text: 'Só uma thread por vez pode ficar entre a leitura e a gravação. Recomece e tente quebrar: o lock faz a outra thread esperar.' }
    : { good: true, title: 'Certo, mas só por causa da ordem', text: 'Uma thread terminou antes de a outra ler o contador, e nada no código garante isso. Recomece e alterne as threads.' }
}

function ThreadCard({ id, race, onStep }) {
  const thread = race.threads[id]
  const lines = programFor(race.locked)
  const finished = thread.pc === lines.length

  return (
    <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold">Thread {id}</h3>
        {thread.blocked && <Badge variant="coral">Bloqueada: esperando o lock</Badge>}
        {finished && <Badge variant="green">Terminou</Badge>}
      </div>
      <ol className="font-mono text-sm mb-4">
        {lines.map((op, i) => (
          <li
            key={op}
            aria-current={i === thread.pc ? 'step' : undefined}
            className={`py-1 pr-2 border-l-2 whitespace-nowrap ${race.locked && op !== 'acquire' && op !== 'release' ? 'pl-7' : 'pl-3'} ${
              i === thread.pc
                ? 'border-thread-cyan bg-thread-cyan/10 text-white'
                : `border-transparent ${i < thread.pc ? 'text-gray-600' : 'text-gray-400'}`
            }`}
          >
            {LINES[op]}
          </li>
        ))}
      </ol>
      <p className="font-mono text-sm text-gray-400 mb-4 mt-auto">
        value = <span className="text-thread-yellow">{thread.local ?? '–'}</span>
      </p>
      <Button onClick={() => onStep(id)} disabled={!canStep(race, id)}>Avançar {id}</Button>
    </div>
  )
}

export default function RaceLab() {
  const markComplete = useProgressStore((s) => s.markComplete)
  const [race, setRace] = useState(() => createRace(false))
  const [goals, setGoals] = useState({ broken: false, fixed: false })
  const [wrongRuns, setWrongRuns] = useState(null)

  const result = isDone(race) ? outcome(race) : null

  const start = (locked) => {
    setRace(createRace(locked))
    if (locked !== race.locked) setWrongRuns(null)
  }

  const handleStep = (id) => {
    const next = step(race, id)
    setRace(next)
    if (!isDone(next)) return
    const reached = {
      broken: goals.broken || next.counter !== EXPECTED,
      fixed: goals.fixed || next.locked,
    }
    setGoals(reached)
    if (reached.broken && reached.fixed) markComplete('race')
  }

  const runMany = () => {
    let wrong = 0
    for (let i = 0; i < RANDOM_RUNS; i++) {
      if (runRandom(race.locked) !== EXPECTED) wrong++
    }
    setWrongRuns(wrong)
  }

  return (
    <section id="race" className="min-h-screen py-20 px-6">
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
          <h2 className="text-5xl font-bold mb-4">
            Quebre o <span className="text-gradient">Contador</span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Duas threads somam 1 ao mesmo contador, então ele deveria terminar em {EXPECTED}. Você é o escalonador e decide qual thread avança. Consegue fazer ele terminar em 1?
          </p>
        </motion.div>

        {/* Goals */}
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 mb-8 text-sm">
          {[[goals.broken, 'Perder um incremento'], [goals.fixed, 'Terminar com o lock']].map(([done, label]) => (
            <li key={label} className={done ? 'text-thread-green' : 'text-gray-400'}>
              <span aria-hidden="true">{done ? '✓' : '○'}</span> {label}
              {done && <span className="sr-only"> (concluído)</span>}
            </li>
          ))}
        </ul>

        {/* Lock Selector */}
        <div role="group" aria-label="Proteção" className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-8">
          {[[false, 'Sem lock'], [true, 'Com lock']].map(([locked, label]) => (
            <Button
              key={label}
              variant={race.locked === locked ? 'primary' : 'outline'}
              aria-pressed={race.locked === locked}
              onClick={() => start(locked)}
            >
              {label}
            </Button>
          ))}
        </div>

        {/* Threads and Shared Memory */}
        <div className="grid md:grid-cols-[1fr_12rem_1fr] gap-4 mb-4">
          <ThreadCard id={THREADS[0]} race={race} onStep={handleStep} />
          <div className="max-md:-order-1 bg-dark-surface border border-dark-border rounded-2xl p-5 text-center flex flex-col justify-center">
            <p className="text-sm text-gray-400">Memória compartilhada</p>
            <p className="font-mono text-sm mt-3">counter</p>
            <p className="font-mono text-6xl font-bold text-thread-yellow">{race.counter}</p>
            {race.locked && (
              <p className="text-sm text-gray-400 mt-3">
                Lock: <span className="text-white">{race.owner ? `com a thread ${race.owner}` : 'livre'}</span>
              </p>
            )}
          </div>
          <ThreadCard id={THREADS[1]} race={race} onStep={handleStep} />
        </div>

        {/* History and Result */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="text-sm text-gray-400">O que aconteceu, em ordem</h3>
            <Button size="sm" variant="outline" onClick={() => start(race.locked)} disabled={!race.log.length}>
              ↻ Recomeçar
            </Button>
          </div>
          <ol className="flex flex-wrap items-start gap-2 min-h-8 text-xs font-mono">
            {race.log.map(({ id, op }, i) => (
              <li
                key={i}
                className={`px-2 py-1 rounded border ${
                  op === 'blocked'
                    ? 'border-thread-coral/40 text-thread-coral'
                    : id === THREADS[0]
                    ? 'border-thread-cyan/40 text-thread-cyan'
                    : 'border-thread-green/40 text-thread-green'
                }`}
              >
                {id} {LOG_TEXT[op]}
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
          <Button variant="secondary" className="shrink-0" onClick={runMany}>Rodar 1.000 ordens aleatórias</Button>
          <p aria-live="polite" className="text-sm text-gray-400">
            {wrongRuns === null
              ? 'Em um programa real, você não controla a ordem. Deixe o acaso decidir e conte os resultados errados.'
              : (
                <>
                  <strong className="text-white">Errado em {wrongRuns.toLocaleString('pt-BR')} de 1.000.</strong>{' '}
                  {race.locked
                    ? 'O lock elimina as ordens ruins, em vez de só torná-las raras.'
                    : 'Aqui as threads podem trocar a cada passo. Em código real elas trocam muito menos, então o mesmo erro pode passar em todos os testes e só aparecer em produção.'}
                </>
              )}
          </p>
        </div>

        {/* Runnable Program */}
        <div className="bg-dark-surface border border-dark-border rounded-2xl p-5">
          <h3 className="font-bold mb-1">Rode no seu computador</h3>
          <p className="text-sm text-gray-400 mb-4">
            {race.locked
              ? 'Execute quantas vezes quiser: o resultado é sempre 2000.'
              : 'Deveria dar 2000, e não dá. O GIL do Python não evita isso: a troca de thread pode acontecer entre a leitura e a gravação.'}
          </p>
          <CodeBlock code={program(race.locked)} language="python" />
        </div>
      </div>
    </section>
  )
}
