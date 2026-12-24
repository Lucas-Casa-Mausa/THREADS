import { useState } from 'react'
import Lab, { SharedMemory, ThreadCard } from '../lab/Lab'
import { useProgressStore } from '../../store/progressStore'
import { THREADS } from '../../lib/race'
import { LOCKS, canStep, createDeadlock, isDone, isStuck, lockOrder, randomRunGetsStuck, step } from '../../lib/deadlock'

const RANDOM_RUNS = 1000

const LOG_TEXT = {
  acquire: ({ lock }) => `pega ${lock}`,
  blocked: ({ lock }) => `espera ${lock}`,
  transfer: () => 'transfere',
  release: () => 'libera os dois',
}

const threadLines = ([first, second]) => [
  { text: `with ${first}:`, indent: 0 },
  { text: `with ${second}:`, indent: 1 },
  { text: 'transfer()', indent: 2 },
  { text: '# sai dos dois blocos', indent: 0 },
]

const program = (sameOrder) => `import threading
import time

lock_ana = threading.Lock()
lock_bia = threading.Lock()

def transfer(name, first, second):
    with first:
        time.sleep(0.1)  # dá tempo de a outra thread pegar o outro lock
        with second:
            print(f"{name} transferiu")

# daemon: o programa pode sair mesmo com as threads travadas
a = threading.Thread(target=transfer, args=("A", lock_ana, lock_bia), daemon=True)
b = threading.Thread(target=transfer, args=("B", ${lockOrder(sameOrder, 'B').join(', ')}), daemon=True)
a.start()
b.start()
a.join(timeout=1)
b.join(timeout=1)

stuck = a.is_alive() or b.is_alive()
print("Deadlock: as duas ainda esperam" if stuck else "As duas terminaram")`

function outcome(state) {
  if (isStuck(state)) {
    return {
      good: false,
      title: 'Deadlock',
      text: 'A segura lock_ana e espera lock_bia, que está com B. B segura lock_bia e espera lock_ana, que está com A. Nenhuma solta o que tem, então as duas vão esperar para sempre. Não aparece erro: o programa só para.',
    }
  }
  if (!isDone(state)) return null
  return state.sameOrder
    ? { good: true, title: 'Termina sempre', text: 'As duas pedem lock_ana primeiro. Quem chega depois espera sem segurar nada, então a outra sempre consegue pegar os dois e terminar. Recomece e tente travar.' }
    : { good: true, title: 'Terminou, mas só por causa da ordem', text: 'Uma thread pegou os dois locks antes de a outra pegar o primeiro, e nada no código garante isso. Recomece e alterne as threads.' }
}

export default function DeadlockLab() {
  const markComplete = useProgressStore((s) => s.markComplete)
  const [state, setState] = useState(() => createDeadlock(false))
  const [goals, setGoals] = useState({ stuck: false, fixed: false })
  const [stuckRuns, setStuckRuns] = useState(null)

  const start = (sameOrder) => {
    setState(createDeadlock(sameOrder))
    if (sameOrder !== state.sameOrder) setStuckRuns(null)
  }

  const handleStep = (id) => {
    const next = step(state, id)
    setState(next)
    const reached = {
      stuck: goals.stuck || isStuck(next),
      fixed: goals.fixed || (next.sameOrder && isDone(next)),
    }
    setGoals(reached)
    if (reached.stuck && reached.fixed) markComplete('deadlock')
  }

  const runMany = () => {
    const runs = Array.from({ length: RANDOM_RUNS }, () => randomRunGetsStuck(state.sameOrder))
    setStuckRuns(runs.filter(Boolean).length)
  }

  const threadCard = (id) => {
    const { pc, waitingFor } = state.threads[id]
    const held = LOCKS.filter((lock) => state.owners[lock] === id)
    return (
      <ThreadCard
        id={id}
        lines={threadLines(lockOrder(state.sameOrder, id))}
        pc={pc}
        blocked={waitingFor}
        canStep={canStep(state, id)}
        onStep={handleStep}
      >
        <p>segura: <span className="text-thread-yellow">{held.join(', ') || '–'}</span></p>
        <p>espera: <span className="text-thread-coral">{waitingFor ?? '–'}</span></p>
      </ThreadCard>
    )
  }

  return (
    <Lab
      id="deadlock"
      title={<>Trave o <span className="text-gradient">Programa</span></>}
      intro="Duas transferências ao mesmo tempo: a thread A leva dinheiro de Ana para Bia, e a B, de Bia para Ana. Cada uma precisa do lock das duas contas. Consegue fazer as duas esperarem para sempre?"
      goals={[[goals.stuck, 'Travar as duas threads'], [goals.fixed, 'Terminar com a mesma ordem']]}
      modesLabel="Ordem dos locks"
      modes={[[false, 'Ordens opostas'], [true, 'Mesma ordem']]}
      mode={state.sameOrder}
      onStart={start}
      log={state.log}
      logText={(entry) => LOG_TEXT[entry.op](entry)}
      result={outcome(state)}
      onRandomRuns={runMany}
      randomRuns={stuckRuns === null
        ? 'Agora deixe o acaso decidir a ordem e conte quantas vezes o programa trava.'
        : (
          <>
            <strong className="text-white">Travou em {stuckRuns.toLocaleString('pt-BR')} de 1.000.</strong>{' '}
            {state.sameOrder
              ? 'Com a mesma ordem, nenhuma sequência de passos trava.'
              : 'Aqui as threads podem trocar a cada passo. Em código real elas trocam muito menos, então o programa pode funcionar por muito tempo antes de travar.'}
          </>
        )}
      programNote={state.sameOrder
        ? 'Só mudou a ordem dos locks da thread B. Com muitas contas, use uma ordem fixa para todas, como a do número da conta.'
        : 'Nenhuma das duas transfere. Sem o limite de tempo no join, o programa também esperaria para sempre.'}
      program={program(state.sameOrder)}
    >
      {threadCard(THREADS[0])}
      <SharedMemory>
        {LOCKS.map((lock) => (
          <p key={lock} className="font-mono text-sm mt-4">
            {lock}
            <span className={`block text-xl font-bold ${state.owners[lock] ? 'text-thread-yellow' : 'text-gray-500'}`}>
              {state.owners[lock] ? `com ${state.owners[lock]}` : 'livre'}
            </span>
          </p>
        ))}
      </SharedMemory>
      {threadCard(THREADS[1])}
    </Lab>
  )
}
