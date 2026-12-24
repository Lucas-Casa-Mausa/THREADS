import { useEffect, useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import Card from '../ui/Card'
import Badge from '../ui/Badge'
import { useProgressStore } from '../../store/progressStore'

const concepts = [
  {
    id: 'concurrency',
    title: 'Concorrência',
    badge: 'Conceito',
    badgeVariant: 'cyan',
    description: 'Várias tarefas avançando em períodos que se sobrepõem, mesmo que só uma execute a cada instante.',
    icon: '🔄',
    examples: [
      'Atender várias requisições HTTP',
      'Responder a cliques enquanto processa dados',
      'Fazer I/O com async/await'
    ]
  },
  {
    id: 'parallelism',
    title: 'Paralelismo',
    badge: 'Execução',
    badgeVariant: 'green',
    description: 'Várias tarefas executando no mesmo instante, cada uma em um núcleo de CPU.',
    icon: '⚡',
    examples: [
      'Codificar vídeo em vários núcleos',
      'Multiplicar matrizes grandes',
      'Processar dados em várias máquinas'
    ]
  },
  {
    id: 'threading',
    title: 'Threads',
    badge: 'Implementação',
    badgeVariant: 'coral',
    description: 'Uma forma de obter concorrência. As threads de um processo compartilham memória e podem se revezar ou executar em paralelo.',
    icon: '🧵',
    examples: [
      'Tarefas em segundo plano em servidores web',
      'Várias conexões com o banco de dados',
      'Motores de jogos'
    ]
  }
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
      delayChildren: 0.3
    }
  }
}

const cardVariants = {
  hidden: { 
    opacity: 0, 
    y: 50,
    scale: 0.9
  },
  visible: { 
    opacity: 1, 
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 100,
      damping: 15
    }
  }
}

export default function ConceptCards() {
  const markComplete = useProgressStore((s) => s.markComplete)
  const cardsRef = useRef(null)
  // Only counts once the cards reach the middle of the screen: on desktop
  // their top edge is already visible when the page loads.
  const reached = useInView(cardsRef, { once: true, margin: '0px 0px -50% 0px' })

  useEffect(() => {
    if (reached) markComplete('hero')
  }, [reached, markComplete])

  return (
    <motion.div 
      ref={cardsRef}
      className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-7xl mx-auto px-6"
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-100px" }}
    >
      {concepts.map((concept) => (
        <motion.div key={concept.id} variants={cardVariants}>
          <Card className="h-full flex flex-col space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between">
              <span className="text-4xl">{concept.icon}</span>
              <Badge variant={concept.badgeVariant}>{concept.badge}</Badge>
            </div>

            {/* Title & Description */}
            <div>
              <h3 className="text-2xl font-bold mb-2">{concept.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                {concept.description}
              </p>
            </div>

            {/* Examples */}
            <div className="flex-1">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Exemplos
              </h4>
              <ul className="space-y-2">
                {concept.examples.map((example, i) => (
                  <li key={i} className="text-sm text-gray-400 flex items-start">
                    <span className="text-thread-cyan mr-2">›</span>
                    <span>{example}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  )
}
