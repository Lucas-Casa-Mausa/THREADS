import { describe, expect, it } from 'vitest'
import { MODES, WORKLOADS, simulate } from './scheduler'

const run = (workload, mode) => simulate(WORKLOADS[workload].tasks, MODES[mode])
const timeIn = (task, state) =>
  task.segments.filter((s) => s.state === state).reduce((sum, s) => sum + s.end - s.start, 0)
const sum = (ns) => ns.reduce((a, b) => a + b, 0)
const work = (task, kind) => sum(task.phases.filter((p) => p.kind === kind).map((p) => p.ms))

// Most tasks running at the same instant
const peak = ({ tasks, total }) => {
  let max = 0
  for (let t = 0; t < total; t += 10) {
    const running = tasks.filter((task) =>
      task.segments.some((s) => s.state === 'running' && s.start <= t && t < s.end)
    )
    max = Math.max(max, running.length)
  }
  return max
}

describe('simulate', () => {
  it.each(['sequential', 'concurrent'])('never runs two tasks at once in %s mode', (mode) => {
    expect(peak(run('cpu', mode))).toBe(1)
    expect(peak(run('io', mode))).toBe(1)
  })

  it('runs all tasks at once in parallel mode', () => {
    expect(peak(run('cpu', 'parallel'))).toBe(3)
  })

  it('takes as long as sequential for CPU work on one core', () => {
    expect(run('cpu', 'sequential').total).toBe(330)
    expect(run('cpu', 'concurrent').total).toBe(330)
  })

  it('finishes CPU work in the time of the longest task in parallel', () => {
    expect(run('cpu', 'parallel').total).toBe(150)
  })

  it('overlaps the waits, so one core is enough to speed up I/O work', () => {
    expect(run('io', 'sequential').total).toBe(380)
    expect(run('io', 'concurrent').total).toBe(180)
    expect(run('io', 'parallel').total).toBe(160)
  })

  it('interleaves CPU work instead of finishing one task before the next', () => {
    const [a] = run('cpu', 'concurrent').tasks
    expect(a.segments.filter((s) => s.state === 'running').length).toBeGreaterThan(1)
  })

  it('makes a task that comes back from I/O wait at most one turn', () => {
    const cpu = (ms) => ({ kind: 'cpu', ms })
    const { tasks } = simulate(
      [
        { id: 'A', phases: [cpu(100)] },
        { id: 'B', phases: [cpu(10), { kind: 'io', ms: 30 }, cpu(20)] },
      ],
      MODES.concurrent
    )
    // A runs alone from 30 ms, so its turn is long over when B is back at 60 ms
    const waits = tasks[1].segments.filter((s) => s.state === 'ready').map((s) => s.end - s.start)
    expect(Math.max(...waits)).toBeLessThanOrEqual(20)
  })

  it('finishes each task before starting the next in sequential mode', () => {
    const { tasks } = run('io', 'sequential')
    const span = tasks.map((t) => {
      const active = t.segments.filter((s) => s.state !== 'ready')
      return [active[0].start, active.at(-1).end]
    })
    expect(span).toEqual([[0, 120], [120, 280], [280, 380]])
  })

  it.each(['cpu', 'io'])('gives every task exactly its %s work, in contiguous segments', (workload) => {
    for (const mode of Object.keys(MODES)) {
      run(workload, mode).tasks.forEach((task, i) => {
        const source = WORKLOADS[workload].tasks[i]
        expect(timeIn(task, 'running')).toBe(work(source, 'cpu'))
        expect(timeIn(task, 'blocked')).toBe(work(source, 'io'))
        expect(task.segments[0].start).toBe(0)
        task.segments.slice(1).forEach((s, j) => expect(s.start).toBe(task.segments[j].end))
      })
    }
  })

  it('reports how much of the core time was used', () => {
    expect(run('cpu', 'sequential').busy).toBe(1)
    expect(run('io', 'sequential').busy).toBeCloseTo(120 / 380)
    expect(run('cpu', 'parallel').busy).toBeCloseTo(330 / 450)
  })

  it('never puts two tasks on the same core at the same time', () => {
    const slots = run('cpu', 'parallel').tasks.flatMap((t) => t.segments).filter((s) => s.state === 'running')
    expect(new Set(slots.map((s) => s.core)).size).toBe(3)
  })
})
