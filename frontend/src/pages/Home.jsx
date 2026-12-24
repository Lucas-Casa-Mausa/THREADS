import { Helmet } from 'react-helmet-async'
import { MotionConfig } from 'framer-motion'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import HeroSection from '../components/hero/HeroSection'
import VisualTimeline from '../components/timeline/VisualTimeline'
import RaceLab from '../components/race/RaceLab'
import DeadlockLab from '../components/deadlock/DeadlockLab'
import SplitTerminal from '../components/code/SplitTerminal'
import QuizSection from '../components/quiz/QuizSection'
import { useOpenAtHash } from '../hooks/useOpenAtHash'
import { useUserStore } from '../store/userStore'

export default function Home() {
  const visit = useUserStore((s) => s.visit)
  useOpenAtHash()

  return (
    <MotionConfig reducedMotion="user">
      <Helmet>
        <title>THREADS - Aprenda concorrência na prática</title>
        <meta name="description" content="Entenda concorrência, paralelismo e threads com simulações interativas" />
      </Helmet>
      
      <Navbar />
      
      {/* A new key drops what the previous user did in the lessons */}
      <main key={visit} className="pt-20">
        <HeroSection />
        <VisualTimeline />
        <RaceLab />
        <DeadlockLab />
        <SplitTerminal />
        <QuizSection />
      </main>
      
      <Footer />
    </MotionConfig>
  )
}
