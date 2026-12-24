import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import { useProgressStore } from '../../store/progressStore'
import RaceLab from './RaceLab'

// Shiki loads its grammars asynchronously, which is irrelevant here
vi.mock('../code/CodeBlock', () => ({ default: ({ code }) => <pre>{code}</pre> }))

const completed = () => useProgressStore.getState().completedSections

describe('RaceLab', () => {
  let view
  const play = async (order) => {
    for (const id of order) await view.click(`Avançar ${id}`)
  }

  beforeEach(async () => {
    useProgressStore.getState().reset()
    view = await render(<RaceLab />)
  })
  afterEach(() => view.unmount())

  it('tells the learner when an update was lost', async () => {
    await play('ABABAB')
    expect(view.text()).toContain('Incremento perdido')
  })

  it('does not call a lucky order safe', async () => {
    await play('AAABBB')
    expect(view.text()).toContain('só por causa da ordem')
  })

  it('shows a thread blocked by the lock and stops it from moving', async () => {
    await view.click('Com lock')
    await play('AAB')
    expect(view.text()).toContain('Bloqueada')
    expect(view.button('Avançar B').disabled).toBe(true)
  })

  it('completes the section after losing an update and then finishing with the lock', async () => {
    await view.click('Com lock')
    await play('AAAAABBBBB')
    expect(completed()).toEqual([])
    await view.click('Sem lock')
    await play('ABABAB')
    expect(completed()).toEqual(['race'])
  })

  it('counts wrong results over many random runs', async () => {
    await view.click('Rodar 1.000')
    expect(view.text()).toMatch(/Errado em [1-9]\d* de 1\.000/)
    await view.click('Com lock')
    expect(view.text()).not.toMatch(/Errado em/)
    await view.click('Rodar 1.000')
    expect(view.text()).toContain('Errado em 0 de 1.000')
  })

  it('shows the runnable program that matches the mode', async () => {
    expect(view.text()).not.toContain('threading.Lock()')
    await view.click('Com lock')
    expect(view.text()).toContain('threading.Lock()')
  })
})
