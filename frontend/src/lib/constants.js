// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Theme Colors
export const THREAD_COLORS = {
  cyan: '#00FFD1',
  green: '#39FF14',
  coral: '#FF6B6B',
  yellow: '#FFD700',
};

// Breakpoints (matching Tailwind defaults)
export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

// Animation Timings
export const ANIMATION = {
  fast: 0.2,
  normal: 0.4,
  slow: 0.8,
  verySlow: 1.2,
};

// Thread Paths (for ThreadCanvas)
export const THREAD_PATHS = [
  { d: "M0,200 C200,100 400,300 800,150", color: THREAD_COLORS.cyan },
  { d: "M0,250 C150,350 500,100 800,200", color: THREAD_COLORS.green },
  { d: "M0,300 C300,200 600,400 800,250", color: THREAD_COLORS.coral },
  { d: "M0,180 C250,280 550,80  800,300", color: THREAD_COLORS.yellow },
];

// Sections of the page, in order. The ids are also the anchors, the progress
// keys and the `section` of each quiz question.
export const SECTIONS = [
  { id: 'hero', label: 'Conceitos', hover: 'hover:text-thread-cyan' },
  { id: 'timeline', label: 'Linha do tempo', hover: 'hover:text-thread-green' },
  { id: 'race', label: 'Condição de corrida', hover: 'hover:text-thread-coral' },
  { id: 'deadlock', label: 'Deadlock', hover: 'hover:text-thread-yellow' },
  { id: 'code', label: 'Exemplos', hover: 'hover:text-thread-cyan' },
  { id: 'quiz', label: 'Quiz', hover: 'hover:text-thread-yellow' },
];

export const sectionLabel = (id) => SECTIONS.find((s) => s.id === id)?.label ?? id;
