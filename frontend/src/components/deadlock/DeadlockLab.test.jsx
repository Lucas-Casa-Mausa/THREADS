import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '../../test/render'
import { useProgressStore } from '../../store/progressStore'
import DeadlockLab from './DeadlockLab'

// Shiki loads its grammars asynchronously, which is irrelevant here
vi.mock('../code/CodeBlock', () => ({ default: ({ code }) => <pre>{code}</pre> }))

const completed = () => useProgressStore.getState().completedSections

describe('DeadlockLab', () => {
  let view
  const play = async (moves) => {
    for (const id of moves) await view.click(`Avançar ${id}`)
  }

  beforeEach(async () => {
    useProgressStore.getState().reset()
    view = await render(<DeadlockLab />)
  })
  afterEach(() => view.unmount())

  it('explains the deadlock once no thread can move', async () => {
    await play('ABA')
    expect(view.text()).not.toContain('esperar para sempre')
    await play('B')
    expect(view.text()).toContain('esperar para sempre')
    expect(view.button('Avançar A').disabled).toBe(true)
    expect(view.button('Avançar B').disabled).toBe(true)
  })

  it('shows what each thread holds and what it waits for', async () => {
    await play('ABA')
    expect(view.text()).toContain('Bloqueada')
    expect(view.text()).toContain('segura: lock_anaespera: lock_bia')
    expect(view.text()).toContain('segura: lock_biaespera: –')
  })

  it('does not call a lucky order safe', async () => {
    await play('AAAABBBB')
    expect(view.text()).toContain('só por causa da ordem')
  })

  it('can start over after a deadlock', async () => {
    await play('ABAB')
    await view.click('Recomeçar')
    expect(view.button('Avançar A').disabled).toBe(false)
    expect(view.text()).not.toContain('esperar para sempre')
  })

  it('completes the section after a deadlock and then finishing with the same order', async () => {
    await view.click('Mesma ordem')
    await play('ABAAABBBB')
    expect(view.text()).toContain('Termina sempre')
    expect(completed()).toEqual([])
    await view.click('Ordens opostas')
    await play('ABAB')
    expect(completed()).toEqual(['deadlock'])
  })

  it('counts deadlocks over many random runs', async () => {
    await view.click('Rodar 1.000')
    expect(view.text()).toMatch(/Travou em [1-9]\d* de 1\.000/)
    await view.click('Mesma ordem')
    expect(view.text()).not.toMatch(/Travou em/)
    await view.click('Rodar 1.000')
    expect(view.text()).toContain('Travou em 0 de 1.000')
  })

  it('changes only the order of the locks in the runnable program', async () => {
    const program = () => view.container.querySelector('pre').textContent.split('\n')
    const opposite = program()
    await view.click('Mesma ordem')
    const same = program()
    expect(same.filter((line, i) => line !== opposite[i])).toEqual([
      'b = threading.Thread(target=transfer, args=("B", lock_ana, lock_bia), daemon=True)',
    ])
  })
})
