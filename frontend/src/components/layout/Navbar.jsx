import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import AuthModal from '../auth/AuthModal'

const sectionLinks = [
  { href: '#hero', label: 'Concepts', hover: 'hover:text-thread-cyan' },
  { href: '#timeline', label: 'Timeline', hover: 'hover:text-thread-green' },
  { href: '#race', label: 'Race', hover: 'hover:text-thread-coral' },
  { href: '#code', label: 'Examples', hover: 'hover:text-thread-cyan' },
  { href: '#quiz', label: 'Quiz', hover: 'hover:text-thread-yellow' },
]

export default function Navbar() {
  const { isAuthenticated, user, logout } = useUserStore()
  const [authMode, setAuthMode] = useState(null) // 'login' | 'register' | null
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const loginFromMenu = () => {
    // The menu item is about to disappear, so leave focus on the menu button
    menuButtonRef.current?.focus()
    setMenuOpen(false)
    setAuthMode('login')
  }

  return (
    <>
      <motion.nav
        className="fixed top-0 left-0 right-0 z-50 bg-dark-bg/80 backdrop-blur-md border-b border-dark-border"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <div className="max-w-8xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-2 group">
              <span className="text-2xl font-bold text-gradient">THREADS</span>
            </Link>

            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-8">
              {sectionLinks.map(({ href, label, hover }) => (
                <a key={href} href={href} className={`text-sm ${hover} transition-colors`}>
                  {label}
                </a>
              ))}
            </div>

            {/* Auth Buttons + Mobile Menu Toggle */}
            <div className="flex items-center gap-3 sm:gap-4">
              {isAuthenticated ? (
                <>
                  <span className="hidden sm:inline text-sm text-gray-400">
                    {user?.username || user?.email}
                  </span>
                  <button
                    onClick={logout}
                    className="text-sm text-gray-400 hover:text-white transition-colors"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setAuthMode('login')}
                    className="hidden sm:inline-block text-sm text-gray-400 hover:text-white transition-colors"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => setAuthMode('register')}
                    className="px-4 py-2 text-sm bg-thread-cyan/10 hover:bg-thread-cyan/20 text-thread-cyan rounded-lg transition-colors"
                  >
                    Sign Up
                  </button>
                </>
              )}
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMenuOpen((isOpen) => !isOpen)}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label="Menu"
                className="md:hidden p-2 -mr-2 rounded-lg text-gray-400 hover:text-white transition-colors"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'}
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          id="mobile-menu"
          hidden={!menuOpen}
          className="md:hidden border-t border-dark-border px-6 py-2"
        >
          {sectionLinks.map(({ href, label, hover }) => (
            <a
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={`block py-3 ${hover} transition-colors`}
            >
              {label}
            </a>
          ))}
          {!isAuthenticated && (
            <button
              type="button"
              onClick={loginFromMenu}
              className="sm:hidden block w-full py-3 text-left text-gray-400 hover:text-white transition-colors"
            >
              Login
            </button>
          )}
        </div>
      </motion.nav>

      <AuthModal
        open={authMode !== null}
        mode={authMode || 'login'}
        onClose={() => setAuthMode(null)}
        onSwitchMode={setAuthMode}
      />
    </>
  )
}
