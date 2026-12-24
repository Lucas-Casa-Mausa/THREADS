import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import TimelineTrack from './TimelineTrack'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import { useProgressStore } from '../../store/progressStore'
import { MODES, WORKLOADS, simulate } from '../../lib/scheduler'

const SLOWDOWN = 20 // one simulated ms takes 20 ms on screen

// Blocked is striped, so the states don't depend on color alone
const STATES = {
  running: { label: 'Running', className: 'bg-thread-cyan' },
  blocked: {
    label: 'Blocked on I/O',
    className: 'bg-[repeating-linear-gradient(45deg,var(--color-thread-coral)_0_4px,transparent_4px_9px)]',
  },
  // Not "for the core": in sequential mode it may be idle, and they still wait
  ready: { label: 'Waiting its turn', className: 'bg-gray-700/60' },
}

const INSIGHTS = {
  io: {
    sequential: "The core is idle during every wait. Task B can't start until A is completely finished, even while A is only waiting for I/O.",
    concurrent: 'Still one core, and only one task runs at any instant, but now the waits overlap: while A is blocked, B and C use the core. That is concurrency without parallelism.',
    parallel: "Three cores barely beat one here, and they are idle most of the time. More cores don't make a wait any shorter.",
  },
  cpu: {
    sequential: 'There is nothing to wait for, so the core is always busy. 330 ms of computing on one core takes 330 ms.',
    concurrent: 'The same total as sequential. Taking turns lets every task make progress, but one core still has to do all the work. Real switches also cost a little, so it would be slightly slower.',
    parallel: 'Now the tasks really run at the same instant, and the total drops to the longest task. This is the case where more cores pay off.',
  },
}

const describe = (segments) =>
  segments.map((s) => {
    const state = STATES[s.state].label.replace(/^\w/, (c) => c.toLowerCase())
    return `${state} ${s.start} to ${s.end} ms`
  }).join(', ')

const simulateAll = (workload) =>
  Object.fromEntries(Object.keys(MODES).map((m) => [m, simulate(WORKLOADS[workload].tasks, MODES[m])]))

export default function VisualTimeline() {
  const markComplete = useProgressStore((s) => s.markComplete)
  const reduceMotion = useReducedMotion()
  const [workload, setWorkload] = useState('io')
  const [mode, setMode] = useState('sequential')
  const [time, setTime] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [finished, setFinished] = useState({}) // { 'io:sequential': true }

  const results = useMemo(() => simulateAll(workload), [workload])
  const { total, tasks } = results[mode]
  const scale = results.sequential.total // same axis for every mode
  const isFinished = Boolean(finished[`${workload}:${mode}`])

  useEffect(() => {
    if (!isRunning) return
    let start = null
    let frame = null
    const tick = (now) => {
      start ??= now
      const elapsed = reduceMotion ? total : Math.min(total, (now - start) / SLOWDOWN)
      setTime(elapsed)
      if (elapsed < total) {
        frame = requestAnimationFrame(tick)
        return
      }
      setIsRunning(false)
      setFinished((f) => ({ ...f, [`${workload}:${mode}`]: true }))
      markComplete('timeline')
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isRunning, reduceMotion, total, workload, mode, markComplete])

  // A mode that was already run opens at its end, so results can be compared
  const open = (nextWorkload, nextMode) => {
    setWorkload(nextWorkload)
    setMode(nextMode)
    setIsRunning(false)
    setTime(finished[`${nextWorkload}:${nextMode}`] ? simulateAll(nextWorkload)[nextMode].total : 0)
  }

  const run = () => {
    setTime(0)
    setIsRunning(true)
  }

  const coreSegments = (core) =>
    tasks.flatMap((task) =>
      task.segments
        .filter((s) => s.state === 'running' && s.core === core)
        .map((s) => ({ ...s, className: 'bg-thread-green border-r border-dark-bg', text: task.id }))
    )

  return (
    <section id="timeline" className="min-h-screen py-20 px-6 bg-dark-surface/30">
      <div className="max-w-4xl mx-auto">
        {/* Section Header */}
        <motion.div 
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="green" className="mb-4">Interactive Demo</Badge>
          <h2 className="text-5xl font-bold mb-4">
            Execution <span className="text-gradient">Timeline</span>
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            The same three tasks, run in three ways. Before you press Run, guess which one finishes first. Then change the kind of work and guess again.
          </p>
        </motion.div>

        {/* Workload Selector */}
        <div role="group" aria-label="Kind of work" className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-4">
          {Object.entries(WORKLOADS).map(([id, { label, hint }]) => (
            <Button
              key={id}
              size="sm"
              variant={workload === id ? 'secondary' : 'ghost'}
              aria-pressed={workload === id}
              onClick={() => open(id, mode)}
            >
              {label} <span className="text-gray-500">({hint})</span>
            </Button>
          ))}
        </div>

        {/* Mode Selector */}
        <div role="group" aria-label="Execution mode" className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mb-8">
          {Object.entries(MODES).map(([id, { label }]) => (
            <Button
              key={id}
              className="max-sm:px-3 max-sm:text-sm"
              variant={mode === id ? 'primary' : 'outline'}
              aria-pressed={mode === id}
              onClick={() => open(workload, id)}
            >
              {label}
            </Button>
          ))}
        </div>

        {/* Lanes */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-4 sm:p-8 mb-6">
          <div className="flex items-center justify-between mb-4 text-sm">
            <span className="text-gray-400">{MODES[mode].hint}</span>
            <span className="font-mono text-thread-yellow">{Math.round(time)} ms</span>
          </div>

          <div className="space-y-2">
            {tasks.map((task) => (
              <TimelineTrack
                key={task.id}
                label={task.name}
                description={isFinished && describe(task.segments)}
                segments={task.segments.map((s) => ({ ...s, className: STATES[s.state].className }))}
                time={time}
                scale={scale}
              />
            ))}
          </div>

          <div className="space-y-2 mt-6 pt-6 border-t border-dark-border">
            {Array.from({ length: MODES[mode].cores }, (_, core) => (
              <TimelineTrack
                key={core}
                label={`Core ${core + 1}`}
                segments={coreSegments(core)}
                time={time}
                scale={scale}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 mt-6">
            <label htmlFor="timeline-time" className="w-14 shrink-0 text-sm text-gray-500">Rewind</label>
            {/* As wide as this mode's total, so the thumb lines up with the lanes */}
            <div className="flex-1 min-w-0">
              <input
                id="timeline-time"
                type="range"
                min={0}
                max={total}
                step={10}
                value={time}
                disabled={!isFinished || isRunning}
                onChange={(e) => setTime(Number(e.target.value))}
                style={{ width: `${(total / scale) * 100}%` }}
                className="block accent-thread-cyan disabled:opacity-30"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-400">
            {Object.values(STATES).map(({ label, className }) => (
              <span key={label} className="flex items-center gap-2">
                <span className={`w-4 h-3 rounded-sm ${className}`} />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="flex justify-center mb-8">
          <Button variant="primary" size="lg" onClick={run} disabled={isRunning}>
            {isRunning ? 'Running...' : isFinished ? '↻ Run again' : `▶ Run ${MODES[mode].label}`}
          </Button>
        </div>

        {/* Comparison */}
        <div className="bg-dark-bg border border-dark-border rounded-2xl p-4 sm:p-8">
          <h3 className="font-bold mb-4">Total time and core use, {WORKLOADS[workload].label}</h3>
          <div className="space-y-3">
            {Object.entries(MODES).map(([id, { label }]) => {
              const done = finished[`${workload}:${id}`]
              return (
                <div key={id} className="grid grid-cols-[6rem_1fr] sm:grid-cols-[6rem_1fr_10rem] items-center gap-x-3 text-sm">
                  <span className={mode === id ? 'text-thread-cyan' : 'text-gray-400'}>{label}</span>
                  <div className="h-2 rounded-full bg-dark-surface overflow-hidden">
                    <div
                      className="h-full bg-thread-yellow transition-[width] duration-500 motion-reduce:transition-none"
                      style={{ width: done ? `${(results[id].total / scale) * 100}%` : 0 }}
                    />
                  </div>
                  <span className="max-sm:col-start-2 font-mono text-gray-400 sm:text-right">
                    {done ? `${results[id].total} ms · ${Math.round(results[id].busy * 100)}% busy` : 'not run yet'}
                  </span>
                </div>
              )
            })}
          </div>
          <p aria-live="polite" className="mt-6 text-gray-300 min-h-18">
            {isFinished && !isRunning && INSIGHTS[workload][mode]}
          </p>
        </div>
      </div>
    </section>
  )
}
