import { THREADS } from './race'

// Two transfers at the same time: A moves money from Ana to Bia, and B from Bia to
// Ana. Each needs the lock of both accounts, and takes one at a time.
// The caller plays the scheduler by choosing which thread moves next.
export const LOCKS = ['lock_ana', 'lock_bia']
const OPPOSITE = { A: LOCKS, B: [...LOCKS].reverse() }
export const lockOrder = (sameOrder, id) => (sameOrder ? LOCKS : OPPOSITE[id])

const PROGRAM_LENGTH = 4 // first lock, second lock, transfer, release both

export const createDeadlock = (sameOrder) => ({
  sameOrder,
  owners: Object.fromEntries(LOCKS.map((lock) => [lock, null])),
  threads: Object.fromEntries(THREADS.map((id) => [id, { pc: 0, waitingFor: null }])),
  log: [],
})

const isFinished = (state, id) => state.threads[id].pc === PROGRAM_LENGTH
export const canStep = (state, id) => !isFinished(state, id) && !state.threads[id].waitingFor
export const isDone = (state) => THREADS.every((id) => isFinished(state, id))
export const isStuck = (state) => !isDone(state) && !THREADS.some((id) => canStep(state, id))

export function step(state, id) {
  if (!canStep(state, id)) return state

  const { pc } = state.threads[id]
  const lock = lockOrder(state.sameOrder, id)[pc] // undefined after the two locks
  let { owners, threads } = state
  let entry

  if (lock && owners[lock]) {
    threads = { ...threads, [id]: { pc, waitingFor: lock } }
    entry = { id, op: 'blocked', lock }
  } else {
    if (lock) {
      owners = { ...owners, [lock]: id }
      entry = { id, op: 'acquire', lock }
    } else if (pc === PROGRAM_LENGTH - 1) {
      // Both locks are free again, so whoever waited for one can try again
      owners = createDeadlock().owners
      threads = Object.fromEntries(THREADS.map((t) => [t, { ...threads[t], waitingFor: null }]))
      entry = { id, op: 'release' }
    } else {
      entry = { id, op: 'transfer' }
    }
    threads = { ...threads, [id]: { pc: pc + 1, waitingFor: null } }
  }

  return { ...state, owners, threads, log: [...state.log, entry] }
}

// One full run with random scheduling
export function randomRunGetsStuck(sameOrder, random = Math.random) {
  let state = createDeadlock(sameOrder)
  while (!isDone(state) && !isStuck(state)) {
    const options = THREADS.filter((id) => canStep(state, id))
    state = step(state, options[Math.floor(random() * options.length)])
  }
  return isStuck(state)
}
