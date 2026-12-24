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
    await view.click('Executar')
    await advance(0)
    await advance(60000)
  }

  it('records progress only when a simulation reaches the end', async () => {
    await view.click('Executar')
    await advance(0)
    await advance(1000)
    expect(completed()).toEqual([])
    await advance(60000)
    expect(completed()).toEqual(['timeline'])
  })

  it('keeps the total of each mode already run, to compare them', async () => {
    await view.click('Cálculo')
    await runToEnd()
    await view.click('Concorrente')
    await runToEnd()
    expect(view.text().match(/330 ms · /g)).toHaveLength(2)
    expect(view.text()).toContain('ainda não executado')
  })

  it('explains the result only after the run', async () => {
    const insight = 'esperas se sobrepõem'
    await view.click('Concorrente')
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
    const lane = view.container.querySelector('[role=img][aria-label^="Tarefa A"]')
    expect(lane.getAttribute('aria-label')).toBe(
      'Tarefa A: executando de 0 a 20 ms, bloqueada em I/O de 20 a 100 ms, executando de 100 a 120 ms'
    )
  })

  it('does not say a task waits for the core, which is idle during the I/O of another', async () => {
    await runToEnd()
    const lane = view.container.querySelector('[role=img][aria-label^="Tarefa B"]')
    expect(lane.getAttribute('aria-label')).toContain('esperando a vez de 0 a 120 ms')
    expect(view.text()).toContain('Esperando a vez')
    expect(view.text()).not.toContain('Esperando o núcleo')
  })
})
