// Two threads run `counter += 1` once each, one machine-sized step at a time.
// The caller plays the scheduler by choosing which thread moves next.
export const THREADS = ['A', 'B']
export const EXPECTED = THREADS.length

const INCREMENT = ['read', 'add', 'write']
export const programFor = (locked) => (locked ? ['acquire', ...INCREMENT, 'release'] : INCREMENT)

export const createRace = (locked) => ({
  locked,
  counter: 0,
  owner: null, // thread holding the lock
  threads: Object.fromEntries(THREADS.map((id) => [id, { pc: 0, local: null, blocked: false }])),
  log: [],
})

const isFinished = (state, id) => state.threads[id].pc === programFor(state.locked).length
export const isDone = (state) => THREADS.every((id) => isFinished(state, id))
export const canStep = (state, id) => !isFinished(state, id) && !state.threads[id].blocked

export function step(state, id) {
  if (!canStep(state, id)) return state

  const thread = state.threads[id]
  const op = programFor(state.locked)[thread.pc]
  if (op === 'acquire' && state.owner) {
    return {
      ...state,
      threads: { ...state.threads, [id]: { ...thread, blocked: true } },
      log: [...state.log, { id, op: 'blocked' }],
    }
  }

  let { counter, owner } = state
  let { local } = thread
  const threads = { ...state.threads }
  if (op === 'acquire') owner = id
  if (op === 'read') local = counter
  if (op === 'add') local += 1
  if (op === 'write') counter = local
  if (op === 'release') {
    owner = null
    THREADS.forEach((other) => { threads[other] = { ...threads[other], blocked: false } })
  }
  threads[id] = { pc: thread.pc + 1, local, blocked: false }

  return { ...state, counter, owner, threads, log: [...state.log, { id, op }] }
}

// One full run with random scheduling; returns the final counter
export function runRandom(locked, random = Math.random) {
  let state = createRace(locked)
  while (!isDone(state)) {
    const options = THREADS.filter((id) => canStep(state, id))
    state = step(state, options[Math.floor(random() * options.length)])
  }
  return state.counter
}
