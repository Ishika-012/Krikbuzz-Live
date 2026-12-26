import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Loader2, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchMatches } from '../api/matches'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

const FEATURES = [
  {
    title: 'Ball-by-ball live',
    desc: 'Sub-second score updates, reconnect catch-up, and wicket push alerts.',
  },
  {
    title: 'Predict every over',
    desc: 'Lock run buckets before each over and earn points automatically.',
  },
  {
    title: 'AI commentary & Q&A',
    desc: 'Instant insights and answers grounded in live match data.',
  },
  {
    title: 'Live fan chat',
    desc: 'Cheer together with rate-limited, moderated match rooms.',
  },
]

const TEAM_THEME = {
  IND: { code: 'IN', bg: '#1E40AF', ring: '#BFDBFE', glow: 'rgba(59, 130, 246, 0.22)' },
  AUS: { code: 'AU', bg: '#F59E0B', ring: '#FDE68A', glow: 'rgba(245, 158, 11, 0.24)' },
  ENG: { code: 'EN', bg: '#BE123C', ring: '#FECDD3', glow: 'rgba(190, 18, 60, 0.20)' },
  SA: { code: 'SA', bg: '#047857', ring: '#A7F3D0', glow: 'rgba(4, 120, 87, 0.22)' },
  NZ: { code: 'NZ', bg: '#0F172A', ring: '#CBD5E1', glow: 'rgba(15, 23, 42, 0.16)' },
  PAK: { code: 'PK', bg: '#15803D', ring: '#BBF7D0', glow: 'rgba(21, 128, 61, 0.22)' },
}

function getTeamTheme(team = '') {
  const key = team.toUpperCase()
  return (
    TEAM_THEME[key] || {
      code: key.slice(0, 2) || 'TM',
      bg: '#334155',
      ring: '#CBD5E1',
      glow: 'rgba(51, 65, 85, 0.18)',
    }
  )
}

function CricketBallIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0 text-[#0F1F4B]"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path
        d="M5.5 18.5C9.5 14.5 14.5 9.5 18.5 5.5"
        stroke="white"
        strokeWidth="1.4"
        strokeDasharray="2 1.8"
        fill="none"
      />
      <path
        d="M7 20C11 16 16 11 20 7"
        stroke="white"
        strokeWidth="1.1"
        strokeOpacity="0.85"
        fill="none"
      />
    </svg>
  )
}

export default function Home() {
  const { user, token } = useAuth()
  const navigate = useNavigate()

  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
    }
  }, [token, navigate])

  const loadMatches = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchMatches()
      setMatches(Array.isArray(data?.matches) ? data.matches : [])
    } catch (err) {
      setError(err.message || 'Failed to load matches.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) {
      loadMatches()
    }
  }, [token, loadMatches])

  if (!token || !user) return null

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] flex flex-col">
      <Navbar />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8 sm:py-10 space-y-8">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Live Matches
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Every ball, every over, live on{' '}
              <span className="font-semibold text-[#DC2626]">Krikbuzz Live</span>. Pick a match to jump in.
            </p>
          </div>

          <button
            type="button"
            onClick={loadMatches}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-slate-700 transition cursor-pointer self-start sm:self-auto shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {/* Matches List */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#DC2626]" aria-hidden="true" />
            <span>Loading matches...</span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="bg-white rounded-2xl border border-rose-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 text-sm text-rose-700">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-bold">Could not load matches</div>
                <p className="text-rose-600 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadMatches}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {!loading && !error && matches.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <h2 className="text-lg font-extrabold text-slate-900">No matches available</h2>
            <p className="text-sm text-slate-500">
              Make sure the backend simulator is running, then refresh.
            </p>
          </div>
        )}

        {!loading && !error && matches.length > 0 && (
          <div
            className={
              matches.length === 1
                ? 'max-w-3xl mx-auto'
                : 'grid grid-cols-1 lg:grid-cols-2 gap-5'
            }
          >
            {matches.map((match) => {
              const isLive = match.status === 'live'
              const score = match.score || { runs: 0, wickets: 0, overs: '0.0', runRate: 0 }
              const isSecondInnings = match.innings === 2 && match.target !== null
              const runsNeeded = isSecondInnings
                ? Math.max(0, match.target - (score.runs || 0))
                : null

              const leftTeam = match.teamA || match.battingTeam
              const rightTeam = match.teamB || (match.battingTeam === match.teamA ? '' : match.teamA)
              const leftTheme = getTeamTheme(leftTeam)
              const rightTheme = getTeamTheme(rightTeam)

              return (
                <Link
                  key={match.matchId}
                  to={`/match/${encodeURIComponent(match.matchId)}`}
                  state={{ match }}
                  style={{
                    background: `linear-gradient(105deg, ${leftTheme.glow} 0%, #F8FAFC 34%, #FFFFFF 50%, #F8FAFC 66%, ${rightTheme.glow} 100%)`,
                  }}
                  className="group relative rounded-3xl border border-slate-200/90 shadow-md hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between"
                >
                  {/* Subtle Stadium Sweeps */}
                  <svg
                    viewBox="0 0 800 220"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,120 Q120,175 240,185 L240,220 L0,220 Z"
                      fill={leftTheme.glow}
                    />
                    <path
                      d="M800,115 Q680,175 560,185 L560,220 L800,220 Z"
                      fill={rightTheme.glow}
                    />
                    <path
                      d="M0,175 Q400,218 800,175"
                      fill="none"
                      stroke="#94A3B8"
                      strokeOpacity="0.22"
                      strokeWidth="2"
                    />
                    <path
                      d="M0,186 Q400,228 800,186"
                      fill="none"
                      stroke="#94A3B8"
                      strokeOpacity="0.16"
                      strokeWidth="1.5"
                    />
                  </svg>

                  {/* Card Body */}
                  <div className="relative z-10 px-4 sm:px-7 pt-5 pb-6 space-y-5">
                    {/* Top Row Badges */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-extrabold tracking-wide ${
                          isLive
                            ? 'bg-rose-100/90 text-[#DC2626]'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isLive && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#DC2626] animate-pulse"
                            aria-hidden="true"
                          />
                        )}
                        {isLive ? 'LIVE' : 'FINAL'}
                      </span>

                      <span className="px-3 py-1 rounded-full bg-indigo-100/80 text-[#0F1F4B] font-bold tabular-nums">
                        {match.maxOvers || 20} Overs · Innings {match.innings}
                      </span>
                    </div>

                    {/* Title Divider */}
                    <div className="flex items-center justify-center gap-3 max-w-sm mx-auto">
                      <span className="h-px flex-1 bg-slate-300/80" />
                      <span className="text-sm sm:text-base font-extrabold tracking-wide text-[#0F1F4B] whitespace-nowrap">
                        {leftTeam} vs {rightTeam}
                      </span>
                      <span className="h-px flex-1 bg-slate-300/80" />
                    </div>

                    {/* Main Score Showcase */}
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5 py-1">
                      {/* Left Team Crest */}
                      <div className="flex flex-col items-center gap-1.5">
                        <div
                          className="w-14 h-14 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105"
                          style={{
                            backgroundColor: leftTheme.ring,
                            padding: '6px',
                          }}
                        >
                          <span
                            className="w-full h-full rounded-full flex items-center justify-center text-base sm:text-2xl font-extrabold text-white tracking-tight"
                            style={{ backgroundColor: leftTheme.bg }}
                          >
                            {leftTheme.code}
                          </span>
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-[#0F1F4B] tracking-wide flex items-center gap-1">
                          {leftTeam}
                          {match.battingTeam === leftTeam && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-label="Batting" />
                          )}
                        </span>
                      </div>

                      {/* Center Score */}
                      <div className="px-3 sm:px-7 border-x border-slate-300/70 flex flex-col items-center text-center tabular-nums">
                        <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap justify-center">
                          <span className="text-2xl sm:text-5xl font-black tracking-tight text-[#0F1F4B] leading-none">
                            {score.runs}/{score.wickets}
                          </span>
                          <span className="text-xs sm:text-base font-semibold text-slate-500">
                            ({score.overs} ov)
                          </span>
                        </div>
                        {isSecondInnings && match.innings1Score && (
                          <div className="mt-1.5 text-[11px] sm:text-xs font-semibold text-slate-500">
                            1st Inn: {match.bowlingTeam} {match.innings1Score.runs}/{match.innings1Score.wickets} ({match.innings1Score.overs})
                          </div>
                        )}
                      </div>

                      {/* Right Team Crest */}
                      <div className="flex flex-col items-center gap-1.5">
                        <div
                          className="w-14 h-14 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105"
                          style={{
                            backgroundColor: rightTheme.ring,
                            padding: '6px',
                          }}
                        >
                          <span
                            className="w-full h-full rounded-full flex items-center justify-center text-base sm:text-2xl font-extrabold text-white tracking-tight"
                            style={{ backgroundColor: rightTheme.bg }}
                          >
                            {rightTheme.code}
                          </span>
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-[#0F1F4B] tracking-wide flex items-center gap-1">
                          {rightTeam}
                          {match.battingTeam === rightTeam && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-label="Batting" />
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Frosted Bar */}
                  <div className="relative z-10 mx-2.5 mb-2.5 px-4 sm:px-5 py-2.5 rounded-2xl bg-white/85 backdrop-blur-sm border border-white/90 shadow-xs flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="inline-flex items-center gap-2 font-bold text-[#0F1F4B] tabular-nums">
                      <CricketBallIcon />
                      {isSecondInnings
                        ? runsNeeded === 0
                          ? `${match.battingTeam} reached target!`
                          : `Target ${match.target} · Need ${runsNeeded}`
                        : '1st Innings'}
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0F1F4B] group-hover:text-[#DC2626] transition">
                      Open match
                      <ArrowRight
                        className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}

        {/* Features Section */}
        <section aria-label="Features" className="pt-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            What&apos;s inside Krikbuzz Live
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {FEATURES.map(({ title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-xs space-y-1"
              >
                <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
