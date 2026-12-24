// Deterministic scheduler behind the timeline. Times are in simulated ms and
// every duration is a multiple of TICK.
const TICK = 10
const QUANTUM = 20 // CPU time a task gets before the core moves on to the next one

const cpu = (ms) => ({ kind: 'cpu', ms })
const io = (ms) => ({ kind: 'io', ms })

export const WORKLOADS = {
  io: {
    label: 'Espera',
    hint: 'I/O, como rede e disco',
    tasks: [
      { id: 'A', name: 'Tarefa A', phases: [cpu(20), io(80), cpu(20)] },
      { id: 'B', name: 'Tarefa B', phases: [cpu(20), io(120), cpu(20)] },
      { id: 'C', name: 'Tarefa C', phases: [cpu(20), io(60), cpu(20)] },
    ],
  },
  cpu: {
    label: 'Cálculo',
    hint: 'CPU o tempo todo',
    tasks: [
      { id: 'A', name: 'Tarefa A', phases: [cpu(100)] },
      { id: 'B', name: 'Tarefa B', phases: [cpu(150)] },
      { id: 'C', name: 'Tarefa C', phases: [cpu(80)] },
    ],
  },
}

export const MODES = {
  sequential: { label: 'Sequencial', hint: '1 núcleo, uma tarefa por vez', cores: 1, oneAtATime: true },
  concurrent: { label: 'Concorrente', hint: '1 núcleo, revezando', cores: 1, oneAtATime: false },
  parallel: { label: 'Paralelo', hint: '3 núcleos, um por tarefa', cores: 3, oneAtATime: false },
}

// Returns when each task was ready (waiting for a core), running or blocked
// (waiting for I/O), and the share of core time used: { total, busy, tasks }
export function simulate(tasks, { cores, oneAtATime }) {
  const jobs = tasks.map((task) => ({
    ...task, phase: 0, left: task.phases[0].ms, state: 'ready', core: null, slice: 0, segments: [],
  }))
  const pending = [...jobs]
  const queue = oneAtATime ? [pending.shift()] : pending.splice(0)

  let now = 0
  for (; jobs.some((job) => job.state !== 'done'); now += TICK) {
    for (let core = 0; core < cores; core++) {
      if (queue.length && !jobs.some((job) => job.core === core)) {
        Object.assign(queue.shift(), { state: 'running', core, slice: 0 })
      }
    }

    const active = jobs.filter((job) => job.state !== 'done')
    active.forEach((job) => {
      record(job, now)
      if (job.state === 'ready') return
      job.left -= TICK
      job.slice += TICK
    })

    active.forEach((job) => {
      if (job.state === 'ready') return
      if (job.left === 0) {
        const next = job.phases[++job.phase]
        job.core = null
        job.left = next?.ms
        job.state = !next ? 'done' : next.kind === 'io' ? 'blocked' : 'ready'
        if (job.state === 'ready') queue.push(job)
        if (job.state === 'done' && pending.length) queue.push(pending.shift())
      } else if (job.state === 'running' && job.slice === QUANTUM && queue.length) {
        Object.assign(job, { state: 'ready', core: null })
        queue.push(job)
      }
    })
  }

  const running = jobs.flatMap((job) => job.segments).filter((s) => s.state === 'running')
  const cpuTime = running.reduce((sum, s) => sum + s.end - s.start, 0)

  return {
    total: now,
    busy: cpuTime / (cores * now),
    tasks: jobs.map(({ id, name, segments }) => ({ id, name, segments })),
  }
}

// Extend the task's last segment, or open a new one when its state changed
function record({ segments, state, core }, start) {
  const last = segments.at(-1)
  if (last?.state === state && last.core === core) last.end = start + TICK
  else segments.push({ state, core, start, end: start + TICK })
}
