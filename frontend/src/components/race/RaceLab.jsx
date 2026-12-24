import { useState } from 'react'
import Lab, { SharedMemory, ThreadCard } from '../lab/Lab'
import { useProgressStore } from '../../store/progressStore'
import { EXPECTED, THREADS, canStep, createRace, isDone, programFor, runRandom, step } from '../../lib/race'

const RANDOM_RUNS = 1000

const LINES = {
  acquire: 'with lock:',
  read: 'value = counter',
  add: 'value = value + 1',
  write: 'counter = value',
  release: '# sai do bloco',
}

const LOG_TEXT = {
  acquire: 'pega o lock',
  read: 'lê',
  add: 'soma 1',
  write: 'grava',
  release: 'libera o lock',
  blocked: 'fica bloqueada',
}

const program = (locked) => `import threading
import time

counter = 0
${locked ? 'lock = threading.Lock()\n' : ''}
def add():
    global counter
    for _ in range(1000):
${locked
    ? `        with lock:
            value = counter      # lê
            time.sleep(0)        # as outras rodam, mas não entram
            counter = value + 1  # grava`
    : `        value = counter      # lê
        time.sleep(0)        # deixa a outra thread rodar
        counter = value + 1  # grava`}

threads = [threading.Thread(target=add) for _ in range(2)]
for t in threads:
    t.start()
for t in threads:
    t.join()

print(f"Esperado: 2000, obtido: {counter}")`

function outcome({ locked, counter }) {
  if (counter !== EXPECTED) {
    return {
      good: false,
      title: 'Incremento perdido',
      text: `Foram dois incrementos, mas o contador marca ${counter}. As duas threads leram o mesmo valor, então a segunda gravação apagou a primeira. Nenhum erro, nenhum aviso, só um número errado.`,
    }
  }
  return locked
    ? { good: true, title: 'Certo, em qualquer ordem', text: 'Só uma thread por vez pode ficar entre a leitura e a gravação. Recomece e tente quebrar: o lock faz a outra thread esperar.' }
    : { good: true, title: 'Certo, mas só por causa da ordem', text: 'Uma thread terminou antes de a outra ler o contador, e nada no código garante isso. Recomece e alterne as threads.' }
}

export default function RaceLab() {
  const markComplete = useProgressStore((s) => s.markComplete)
  const [race, setRace] = useState(() => createRace(false))
  const [goals, setGoals] = useState({ broken: false, fixed: false })
  const [wrongRuns, setWrongRuns] = useState(null)

  const start = (locked) => {
    setRace(createRace(locked))
    if (locked !== race.locked) setWrongRuns(null)
  }

  const handleStep = (id) => {
    const next = step(race, id)
    setRace(next)
    if (!isDone(next)) return
    const reached = {
      broken: goals.broken || next.counter !== EXPECTED,
      fixed: goals.fixed || next.locked,
    }
    setGoals(reached)
    if (reached.broken && reached.fixed) markComplete('race')
  }

  const runMany = () => {
    let wrong = 0
    for (let i = 0; i < RANDOM_RUNS; i++) {
      if (runRandom(race.locked) !== EXPECTED) wrong++
    }
    setWrongRuns(wrong)
  }

  const threadCard = (id) => (
    <ThreadCard
      id={id}
      lines={programFor(race.locked).map((op) => ({
        text: LINES[op],
        indent: race.locked && op !== 'acquire' && op !== 'release' ? 1 : 0,
      }))}
      pc={race.threads[id].pc}
      blocked={race.threads[id].blocked}
      canStep={canStep(race, id)}
      onStep={handleStep}
    >
      value = <span className="text-thread-yellow">{race.threads[id].local ?? '–'}</span>
    </ThreadCard>
  )

  return (
    <Lab
      id="race"
      title={<>Quebre o <span className="text-gradient">Contador</span></>}
      intro={`Duas threads somam 1 ao mesmo contador, então ele deveria terminar em ${EXPECTED}. Você é o escalonador e decide qual thread avança. Consegue fazer ele terminar em 1?`}
      goals={[[goals.broken, 'Perder um incremento'], [goals.fixed, 'Terminar com o lock']]}
      modesLabel="Proteção"
      modes={[[false, 'Sem lock'], [true, 'Com lock']]}
      mode={race.locked}
      onStart={start}
      log={race.log}
      logText={({ op }) => LOG_TEXT[op]}
      result={isDone(race) ? outcome(race) : null}
      onRandomRuns={runMany}
      randomRuns={wrongRuns === null
        ? 'Em um programa real, você não controla a ordem. Deixe o acaso decidir e conte os resultados errados.'
        : (
          <>
            <strong className="text-white">Errado em {wrongRuns.toLocaleString('pt-BR')} de 1.000.</strong>{' '}
            {race.locked
              ? 'O lock elimina as ordens ruins, em vez de só torná-las raras.'
              : 'Aqui as threads podem trocar a cada passo. Em código real elas trocam muito menos, então o mesmo erro pode passar em todos os testes e só aparecer em produção.'}
          </>
        )}
      programNote={race.locked
        ? 'Execute quantas vezes quiser: o resultado é sempre 2000.'
        : 'Deveria dar 2000, e não dá. O GIL do Python não evita isso: a troca de thread pode acontecer entre a leitura e a gravação.'}
      program={program(race.locked)}
    >
      {threadCard(THREADS[0])}
      <SharedMemory>
        <p className="font-mono text-sm mt-3">counter</p>
        <p className="font-mono text-6xl font-bold text-thread-yellow">{race.counter}</p>
        {race.locked && (
          <p className="text-sm text-gray-400 mt-3">
            Lock: <span className="text-white">{race.owner ? `com a thread ${race.owner}` : 'livre'}</span>
          </p>
        )}
      </SharedMemory>
      {threadCard(THREADS[1])}
    </Lab>
  )
}
