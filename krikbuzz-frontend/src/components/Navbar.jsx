import { Link } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'
}

const AVATAR_COLORS = [
  '#2563EB', // blue
  '#7C3AED', // violet
  '#DB2777', // pink
  '#059669', // emerald
  '#0891B2', // cyan
  '#EA580C', // orange
  '#4F46E5', // indigo
  '#0D9488', // teal
]

function getAvatarColor(seed = '') {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth()

  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-slate-200">
      <div className="relative max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-extrabold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg shrink-0"
        >
          <span
            className="w-7 h-7 rounded-lg bg-[#DC2626] text-white flex items-center justify-center text-sm font-black shadow-xs"
            aria-hidden="true"
          >
            K
          </span>
          <span className="text-base">
            Krikbuzz<span className="text-[#DC2626]">Live</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <>
              <span
                title={user?.name}
                aria-label={user?.name}
                style={{ backgroundColor: getAvatarColor(user?.email || user?.name) }}
                className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center mr-1 shadow-xs"
              >
                {getInitials(user?.name)}
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
