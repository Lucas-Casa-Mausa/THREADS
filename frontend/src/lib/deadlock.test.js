import { describe, expect, it } from 'vitest'
import { canStep, createDeadlock, isDone, isStuck, randomRunGetsStuck, step } from './deadlock'

const play = (sameOrder, moves) => [...moves].reduce(step, createDeadlock(sameOrder))

// Every state reachable by some order of steps in which no thread can move
const explore = (state) => {
  const options = ['A', 'B'].filter((id) => canStep(state, id))
  return options.length ? options.flatMap((id) => explore(step(state, id))) : [state]
}

describe('threads that take the locks in opposite orders', () => {
  it('get stuck when each holds what the other needs', () => {
    const stuck = play(false, 'ABAB')
    expect(isStuck(stuck)).toBe(true)
    expect(isDone(stuck)).toBe(false)
    expect(stuck.owners).toEqual({ lock_ana: 'A', lock_bia: 'B' })
    expect(stuck.threads.A.waitingFor).toBe('lock_bia')
    expect(stuck.threads.B.waitingFor).toBe('lock_ana')
  })

  it('are not stuck while one of them has not tried yet', () => {
    expect(isStuck(play(false, 'ABA'))).toBe(false)
  })

  it('finish when one runs before the other', () => {
    const end = play(false, 'AAAABBBB')
    expect(isDone(end)).toBe(true)
    expect(isStuck(end)).toBe(false)
    expect(end.owners).toEqual({ lock_ana: null, lock_bia: null })
  })

  it('wait only until the other releases both locks', () => {
    const waiting = play(false, 'AAB')
    expect(canStep(waiting, 'B')).toBe(false)
    const released = play(false, 'AABAA')
    expect(released.threads.B.waitingFor).toBe(null)
    expect(step(released, 'B').owners.lock_bia).toBe('B')
  })

  it('record what each step did, and to which lock', () => {
    const { log } = play(false, 'ABA')
    expect(log).toEqual([
      { id: 'A', op: 'acquire', lock: 'lock_ana' },
      { id: 'B', op: 'acquire', lock: 'lock_bia' },
      { id: 'A', op: 'blocked', lock: 'lock_bia' },
    ])
  })
})

describe('every possible order of steps', () => {
  it('may or may not get stuck when the locks are taken in opposite orders', () => {
    expect(new Set(explore(createDeadlock(false)).map(isStuck))).toEqual(new Set([true, false]))
  })

  it('finishes when the locks are taken in the same order', () => {
    const ends = explore(createDeadlock(true))
    expect(ends.length).toBeGreaterThan(1)
    expect(ends.every(isDone)).toBe(true)
  })
})

describe('step', () => {
  it('ignores a thread that is blocked or has finished', () => {
    const stuck = play(false, 'ABAB')
    expect(step(stuck, 'A')).toBe(stuck)
    const finished = play(false, 'AAAA')
    expect(step(finished, 'A')).toBe(finished)
  })

  it('does not change the state it receives', () => {
    const start = createDeadlock(false)
    step(start, 'A')
    expect(start).toEqual(createDeadlock(false))
  })
})

describe('randomRunGetsStuck', () => {
  it('lets the scheduler decide when the orders are opposite', () => {
    const alternate = () => { let n = 0; return () => (n++ % 2 ? 0.9 : 0.1) }
    expect(randomRunGetsStuck(false, alternate())).toBe(true)
    expect(randomRunGetsStuck(false, () => 0.1)).toBe(false)
  })

  it('never happens with the same order', () => {
    expect(Array.from({ length: 200 }, () => randomRunGetsStuck(true))).not.toContain(true)
  })
})
