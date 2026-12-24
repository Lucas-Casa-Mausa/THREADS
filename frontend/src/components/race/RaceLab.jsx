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
  release: '# leave the block',
}

const LOG_TEXT = {
  acquire: 'takes the lock',
  read: 'reads',
  add: 'adds 1',
  write: 'writes',
  release: 'frees the lock',
  blocked: 'is blocked',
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
            value = counter      # read
            time.sleep(0)        # others may run, but not enter
            counter = value + 1  # write`
    : `        value = counter      # read
        time.sleep(0)        # let the other thread run
        counter = value + 1  # write`}

threads = [threading.Thread(target=add) for _ in range(2)]
for t in threads:
    t.start()
for t in threads:
    t.join()

print(f"Expected 2000, got {counter}")`

function outcome({ locked, counter }) {
  if (counter !== EXPECTED) {
    return {
      good: false,
      title: 'Lost update',
      text: `Two increments, but the counter says ${counter}. Both threads read the same value, so the second write erased the first. No error, no warning, just a wrong number.`,
    }
  }
  return locked
    ? { good: true, title: 'Correct, in any order', text: 'Only one thread at a time can be between the read and the write. Reset and try to break it: the lock makes the other thread wait.' }
    : { good: true, title: 'Correct, but only because of the order', text: 'One thread finished before the other read the counter. Nothing in the code guarantees that. Reset and alternate the threads.' }
}

function ThreadCard({ id, race, onStep }) {
  const thread = race.threads[id]
  const lines = programFor(race.locked)
  const finished = thread.pc === lines.length

  return (
    <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold">Thread {id}</h3>
        {thread.blocked && <Badge variant="coral">Blocked: waiting for the lock</Badge>}
        {finished && <Badge variant="green">Finished</Badge>}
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
      <Button onClick={() => onStep(id)} disabled={!canStep(race, id)}>Step {id}</Button>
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
          <Badge variant="coral" className="mb-4">Hands-on</Badge>
          <h2 className="text-5xl font-bold mb-4">
            Break the <span className="text-gradient">Counter</span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Two threads add 1 to the same counter, so it should end at {EXPECTED}. You are the scheduler: you choose which thread moves next. Can you make it end at 1?
          </p>
        </motion.div>

        {/* Goals */}
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 mb-8 text-sm">
          {[[goals.broken, 'Lose an update'], [goals.fixed, 'Finish with the lock']].map(([done, label]) => (
            <li key={label} className={done ? 'text-thread-green' : 'text-gray-400'}>
              <span aria-hidden="true">{done ? '✓' : '○'}</span> {label}
              {done && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ul>

        {/* Lock Selector */}
        <div role="group" aria-label="Protection" className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-8">
          {[[false, 'Without lock'], [true, 'With lock']].map(([locked, label]) => (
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
            <p className="text-sm text-gray-400">Shared memory</p>
            <p className="font-mono text-sm mt-3">counter</p>
            <p className="font-mono text-6xl font-bold text-thread-yellow">{race.counter}</p>
            {race.locked && (
              <p className="text-sm text-gray-400 mt-3">
                Lock: <span className="text-white">{race.owner ? `held by ${race.owner}` : 'free'}</span>
              </p>
            )}
          </div>
          <ThreadCard id={THREADS[1]} race={race} onStep={handleStep} />
        </div>

        {/* History and Result */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h3 className="text-sm text-gray-400">What happened, in order</h3>
            <Button size="sm" variant="outline" onClick={() => start(race.locked)} disabled={!race.log.length}>
              ↻ Reset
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
          <Button variant="secondary" className="shrink-0" onClick={runMany}>Run 1,000 random orders</Button>
          <p aria-live="polite" className="text-sm text-gray-400">
            {wrongRuns === null
              ? 'In a real program you are not the scheduler. Let chance decide the order and count the wrong results.'
              : (
                <>
                  <strong className="text-white">Wrong in {wrongRuns.toLocaleString('en-US')} of 1,000.</strong>{' '}
                  {race.locked
                    ? 'The lock removes the bad orders instead of making them unlikely.'
                    : 'Here the threads switch at every step. In real code they switch far less often, so the same bug can pass every test and show up only in production.'}
                </>
              )}
          </p>
        </div>

        {/* Runnable Program */}
        <div className="bg-dark-surface border border-dark-border rounded-2xl p-5">
          <h3 className="font-bold mb-1">Try it on your machine</h3>
          <p className="text-sm text-gray-400 mb-4">
            {race.locked
              ? 'Run it as many times as you like: it always prints 2000.'
              : "It should print 2000, and it won't. Python's GIL doesn't help: it can switch threads between the read and the write."}
          </p>
          <CodeBlock code={program(race.locked)} language="python" />
        </div>
      </div>
    </section>
  )
}
