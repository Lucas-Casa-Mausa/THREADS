import { describe, expect, it } from 'vitest'
import { EXPECTED, createRace, isDone, runRandom, step } from './race'

const play = (locked, order) => [...order].reduce(step, createRace(locked))

describe('race without a lock', () => {
  it('counts both increments when the threads do not overlap', () => {
    const end = play(false, 'AAABBB')
    expect(isDone(end)).toBe(true)
    expect(end.counter).toBe(EXPECTED)
  })

  it('loses an increment when both read before either writes', () => {
    const end = play(false, 'ABABAB')
    expect(isDone(end)).toBe(true)
    expect(end.counter).toBe(1)
  })

  it('keeps the value each thread read in its own local variable', () => {
    const mid = play(false, 'AAAB')
    expect(mid.threads.A.local).toBe(1)
    expect(mid.threads.B.local).toBe(1)
    expect(mid.counter).toBe(1)
  })

  it('records the order in which the steps happened', () => {
    const { log } = play(false, 'ABA')
    expect(log.map((e) => `${e.id}:${e.op}`)).toEqual(['A:read', 'B:read', 'A:add'])
  })

  it('ignores a step of a thread that has finished', () => {
    const done = play(false, 'AAA')
    expect(step(done, 'A')).toBe(done)
  })

  it('does not change the state it receives', () => {
    const start = createRace(false)
    step(start, 'A')
    expect(start).toEqual(createRace(false))
  })
})

describe('race with a lock', () => {
  it('blocks the second thread until the first releases the lock', () => {
    const blocked = play(true, 'AAB')
    expect(blocked.owner).toBe('A')
    expect(blocked.threads.B).toMatchObject({ pc: 0, blocked: true })

    const released = [...'AAA'].reduce(step, blocked)
    expect(released.owner).toBe(null)
    expect(released.threads.B.blocked).toBe(false)
    expect(step(released, 'B').owner).toBe('B')
  })

  it('reaches the expected value in every possible order', () => {
    const explore = (state) => {
      if (isDone(state)) return [state.counter]
      return ['A', 'B'].flatMap((id) => {
        const next = step(state, id)
        return next.threads[id].pc > state.threads[id].pc ? explore(next) : []
      })
    }
    expect(new Set(explore(createRace(true)))).toEqual(new Set([EXPECTED]))
    expect(new Set(explore(createRace(false)))).toEqual(new Set([1, EXPECTED]))
  })
})

describe('runRandom', () => {
  it('lets the scheduler decide the result without a lock', () => {
    const alternate = () => { let n = 0; return () => (n++ % 2 ? 0.9 : 0.1) }
    expect(runRandom(false, alternate())).toBe(1)
    expect(runRandom(false, () => 0.1)).toBe(EXPECTED)
  })

  it('always ends with the expected value with a lock', () => {
    const results = Array.from({ length: 200 }, () => runRandom(true))
    expect(results.every((r) => r === EXPECTED)).toBe(true)
  })
})
