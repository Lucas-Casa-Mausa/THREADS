import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import { useProgressStore } from '../../store/progressStore'
import VisualTimeline from './VisualTimeline'

const completed = () => useProgressStore.getState().completedSections

describe('VisualTimeline', () => {
  let view
  let frame
  // Move the animation clock by hand
  const advance = (ms) => act(async () => frame(ms))

  beforeEach(async () => {
    frame = null
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frame = cb; return 1 })
    useProgressStore.getState().reset()
    view = await render(<VisualTimeline />)
  })

  afterEach(async () => {
    await view.unmount()
    vi.restoreAllMocks()
  })

  const runToEnd = async () => {
    await view.click('Run')
    await advance(0)
    await advance(60000)
  }

  it('records progress only when a simulation reaches the end', async () => {
    await view.click('Run')
    await advance(0)
    await advance(1000)
    expect(completed()).toEqual([])
    await advance(60000)
    expect(completed()).toEqual(['timeline'])
  })

  it('keeps the total of each mode already run, to compare them', async () => {
    await view.click('CPU-bound')
    await runToEnd()
    await view.click('Concurrent')
    await runToEnd()
    expect(view.text().match(/330 ms · /g)).toHaveLength(2)
    expect(view.text()).toContain('not run yet')
  })

  it('explains the result only after the run', async () => {
    const insight = 'waits overlap'
    await view.click('Concurrent')
    expect(view.text()).not.toContain(insight)
    await runToEnd()
    expect(view.text()).toContain(insight)
  })

  it('lets the learner scrub through a finished run', async () => {
    const slider = () => view.container.querySelector('input[type=range]')
    expect(slider().disabled).toBe(true)
    await runToEnd()
    expect(slider().disabled).toBe(false)
    expect(slider().value).toBe('380')
  })

  it('describes each lane in text for screen readers after the run', async () => {
    await runToEnd()
    const lane = view.container.querySelector('[role=img][aria-label^="Task A"]')
    expect(lane.getAttribute('aria-label')).toBe(
      'Task A: running 0 to 20 ms, blocked on I/O 20 to 100 ms, running 100 to 120 ms'
    )
  })

  it('does not say a task waits for the core, which is idle during the I/O of another', async () => {
    await runToEnd()
    const lane = view.container.querySelector('[role=img][aria-label^="Task B"]')
    expect(lane.getAttribute('aria-label')).toContain('waiting its turn 0 to 120 ms')
    expect(view.text()).toContain('Waiting its turn')
    expect(view.text()).not.toContain('Waiting for the core')
  })
})
