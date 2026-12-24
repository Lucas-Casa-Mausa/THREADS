import { describe, expect, it } from 'vitest'
import { APPROACHES, WORK, buildExample } from './codeExamples'

const all = Object.keys(WORK).flatMap((work) => Object.keys(APPROACHES).map((a) => [work, a]))

describe('buildExample', () => {
  it.each(all)('%s with %s prints every line the program shows', (work, approach) => {
    const { code, output, seconds } = buildExample(work, approach)
    for (const name of 'ABC') {
      expect(output).toContain(`Início ${name}`)
      expect(output).toContain(`Fim ${name}`)
    }
    expect(output.at(-1)).toBe(`Total: ${seconds.toFixed(1)} s`)
    expect(code).toContain(work === 'io' ? 'sleep(2)' : 'sum(i * i')
  })

  it.each(Object.keys(APPROACHES))('names the %s file so that it shadows no module', (approach) => {
    const module = buildExample('io', approach).file.replace('.py', '')
    expect(['asyncio', 'threading', 'concurrent', 'multiprocessing', 'time']).not.toContain(module)
  })

  it('only changes the task between the two kinds of work', () => {
    const different = (a, b) => a.split('\n').filter((line, i) => line !== b.split('\n')[i])
    const io = buildExample('io', 'threads').code
    const cpu = buildExample('cpu', 'threads').code
    expect(different(io, cpu)).toHaveLength(1)
  })

  it('shows that only processes speed up CPU work', () => {
    const time = (a) => buildExample('cpu', a).seconds
    expect(time('threads')).toBeCloseTo(time('sequential'), 0)
    expect(time('asyncio')).toBeCloseTo(time('sequential'), 0)
    expect(time('processes')).toBeLessThan(time('sequential') / 2)
  })
})
