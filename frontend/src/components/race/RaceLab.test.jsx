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
    for (const id of order) await view.click(`Step ${id}`)
  }

  beforeEach(async () => {
    useProgressStore.getState().reset()
    view = await render(<RaceLab />)
  })
  afterEach(() => view.unmount())

  it('tells the learner when an update was lost', async () => {
    await play('ABABAB')
    expect(view.text()).toContain('Lost update')
  })

  it('does not call a lucky order safe', async () => {
    await play('AAABBB')
    expect(view.text()).toContain('only because of the order')
  })

  it('shows a thread blocked by the lock and stops it from moving', async () => {
    await view.click('With lock')
    await play('AAB')
    expect(view.text()).toContain('Blocked')
    expect(view.button('Step B').disabled).toBe(true)
  })

  it('completes the section after losing an update and then finishing with the lock', async () => {
    await view.click('With lock')
    await play('AAAAABBBBB')
    expect(completed()).toEqual([])
    await view.click('Without lock')
    await play('ABABAB')
    expect(completed()).toEqual(['race'])
  })

  it('counts wrong results over many random runs', async () => {
    await view.click('Run 1,000')
    expect(view.text()).toMatch(/Wrong in [1-9]\d* of 1,000/)
    await view.click('With lock')
    expect(view.text()).not.toMatch(/Wrong in/)
    await view.click('Run 1,000')
    expect(view.text()).toContain('Wrong in 0 of 1,000')
  })

  it('shows the runnable program that matches the mode', async () => {
    expect(view.text()).not.toContain('threading.Lock()')
    await view.click('With lock')
    expect(view.text()).toContain('threading.Lock()')
  })
})
