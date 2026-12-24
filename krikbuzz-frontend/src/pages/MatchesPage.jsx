import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Loader2, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchMatches } from '../api/matches'
import Navbar from '../components/Navbar'

const FEATURES = [
  {
    title: 'Ball-by-ball live',
    desc: 'Sub-second score updates with seamless reconnect catch-up.',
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

export default function MatchesPage() {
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
                ? 'max-w-lg mx-auto'
                : 'grid grid-cols-1 md:grid-cols-2 gap-4'
            }
          >
            {matches.map((match) => {
              const isLive = match.status === 'live'
              const score = match.score || { runs: 0, wickets: 0, overs: '0.0' }
              const isSecondInnings = match.innings === 2 && match.target !== null
              const otherTeam =
                match.battingTeam === match.teamA ? match.teamB : match.teamA

              return (
                <Link
                  key={match.matchId}
                  to={`/match/${encodeURIComponent(match.matchId)}`}
                  state={{ match }}
                  className="group bg-[#EBE1D1] hover:bg-[#E4D8C5] rounded-2xl border border-[#D6C6AE] shadow-sm hover:shadow-md p-5 transition flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-bold border ${
                        isLive
                          ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {isLive && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse"
                          aria-hidden="true"
                        />
                      )}
                      {isLive ? 'LIVE' : 'FINAL'}
                    </span>
                    <span className="text-slate-600 font-medium">
                      {match.maxOvers || 20} Overs · Innings {match.innings}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-lg font-extrabold text-slate-900">
                      {match.title || `${match.teamA} vs ${match.teamB}`}
                    </div>

                    <div className="space-y-1 text-sm tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {match.battingTeam}{' '}
                          <span className="text-[#DC2626]">*</span>
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {score.runs}/{score.wickets}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({score.overs} ov)
                          </span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-600">{otherTeam}</span>
                        <span className="font-semibold text-slate-600">
                          {isSecondInnings && match.innings1Score
                            ? `${match.innings1Score.runs}/${match.innings1Score.wickets} (${match.innings1Score.overs} ov)`
                            : 'Yet to bat'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#D6C6AE]/70 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#B91C1C]">
                      {isSecondInnings ? `Target: ${match.target}` : '1st Innings'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-800 group-hover:translate-x-0.5 transition">
                      Open match
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {FEATURES.map(({ title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-1"
              >
                <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
