// Each example is one task (what it does) run by one approach (how it runs), so
// two programs differ only in the part being compared. `seconds` were measured by
// running these programs on Python 3.14 (12 cores).
export const WORK = {
  io: { label: 'Espera', hint: 'I/O, como rede e disco' },
  cpu: { label: 'Cálculo', hint: 'CPU o tempo todo' },
}

const CPU_LINE = 'sum(i * i for i in range(30_000_000))  # cálculo puro'

const task = (line, prefix = '') => `${prefix}def task(name):
    print(f"Início {name}")
    ${line}
    print(f"Fim {name}")`

const main = (body) => `if __name__ == "__main__":
    start = time.perf_counter()
${body}
    print(f"Total: {time.perf_counter() - start:.1f} s")`

const syncTask = (work) =>
  task(work === 'io' ? 'time.sleep(2)  # espera, como uma chamada de rede' : CPU_LINE)

const withPool = (executor) => (work) => `import time
from concurrent.futures import ${executor}

${syncTask(work)}

${main(`    with ${executor}(3) as pool:
        list(pool.map(task, "ABC"))`)}`

const ONE_BY_ONE = ['Início A', 'Fim A', 'Início B', 'Fim B', 'Início C', 'Fim C']
const OVERLAPPED = ['Início A', 'Início B', 'Início C', 'Fim A', 'Fim B', 'Fim C']

export const APPROACHES = {
  sequential: {
    label: 'Sequencial',
    file: 'sequencial.py',
    code: (work) => `import time

${syncTask(work)}

${main(`    for name in "ABC":
        task(name)`)}`,
    io: {
      seconds: 6.0,
      lines: ONE_BY_ONE,
      insight: 'Cada espera começa depois da outra: 2 + 2 + 2 = 6 s. Durante quase todo esse tempo, o processador não faz nada.',
    },
    cpu: {
      seconds: 2.8,
      lines: ONE_BY_ONE,
      insight: 'Três cálculos seguidos, com um núcleo sempre ocupado. Este é o tempo a bater.',
    },
  },
  threads: {
    label: 'Threads',
    file: 'com_threads.py',
    code: withPool('ThreadPoolExecutor'),
    io: {
      seconds: 2.0,
      lines: OVERLAPPED,
      insight: 'As três esperam ao mesmo tempo, então o total é o de uma espera só. Enquanto uma thread espera, ela libera o GIL e as outras seguem.',
    },
    cpu: {
      seconds: 2.8,
      lines: OVERLAPPED,
      insight: 'Três threads e nenhum ganho. No Python padrão, o GIL deixa só uma thread por vez executar código Python: elas se revezam, e o trabalho total é o mesmo. As versões free-threaded do Python, opcionais, removem esse limite.',
    },
  },
  asyncio: {
    label: 'asyncio',
    file: 'com_asyncio.py',
    code: (work) => `import asyncio
import time

${task(work === 'io' ? 'await asyncio.sleep(2)  # espera, como uma chamada de rede' : CPU_LINE, 'async ')}

async def main():
    await asyncio.gather(*(task(name) for name in "ABC"))

${main('    asyncio.run(main())')}`,
    io: {
      seconds: 2.0,
      lines: OVERLAPPED,
      insight: 'O mesmo ganho, com uma thread só. No await, a tarefa avisa que vai esperar e outra assume. Como cada tarefa custa pouco, funciona bem com milhares de esperas.',
    },
    cpu: {
      seconds: 2.8,
      lines: ONE_BY_ONE,
      insight: 'Repare na ordem: A termina antes de B começar. Sem um await no meio do cálculo, nenhuma outra tarefa consegue assumir, e o programa inteiro fica preso.',
    },
  },
  processes: {
    label: 'Processos',
    file: 'com_processos.py',
    code: withPool('ProcessPoolExecutor'),
    io: {
      seconds: 2.0,
      lines: OVERLAPPED,
      insight: 'Também leva 2 s, mas cada processo gasta mais memória e demora mais para iniciar do que uma thread. Só para esperar, não compensa.',
    },
    cpu: {
      seconds: 1.1,
      lines: OVERLAPPED,
      insight: 'Cada processo tem seu próprio GIL, então os três cálculos executam no mesmo instante, em núcleos diferentes. É aqui que o paralelismo compensa.',
    },
  },
}

export function buildExample(work, approach) {
  const { file, code, [work]: { seconds, lines, insight } } = APPROACHES[approach]
  return { file, code: code(work), seconds, insight, output: [...lines, `Total: ${seconds.toFixed(1)} s`] }
}
