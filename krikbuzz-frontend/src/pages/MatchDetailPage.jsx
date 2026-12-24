import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import {
  fetchLeaderboard,
  fetchMatches,
  fetchMyPredictions,
  simulateNextBall,
  submitPrediction,
} from '../api/matches'
import { useMatchSocket, readLastSeq } from '../hooks/useMatchSocket'
import Navbar from '../components/Navbar'
import ScoreboardCard from '../components/ScoreboardCard'
import QuickPredictStrip from '../components/QuickPredictStrip'
import CommentaryFeed from '../components/CommentaryFeed'
import PredictPanel from '../components/PredictPanel'
import LeaderboardPanel from '../components/LeaderboardPanel'

const BALLS_CACHE_LIMIT = 120

function getBallsCacheKey(matchId) {
  return `krikbuzz_balls_${matchId}`
}

function readCachedBalls(matchId) {
  if (!matchId) return []
  try {
    const raw = sessionStorage.getItem(getBallsCacheKey(matchId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeCachedBalls(matchId, balls) {
  if (!matchId) return
  try {
    sessionStorage.setItem(
      getBallsCacheKey(matchId),
      JSON.stringify(balls.slice(0, BALLS_CACHE_LIMIT))
    )
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export default function MatchDetailPage() {
  const { id: matchId } = useParams()
  const location = useLocation()
  const initialMatch =
    location.state?.match?.matchId === matchId ? location.state.match : null
  const { user, token } = useAuth()
  const navigate = useNavigate()

  const [match, setMatch] = useState(initialMatch)
  const [loadingMatch, setLoadingMatch] = useState(!initialMatch)
  const [loadError, setLoadError] = useState('')

  // Live balls for this match (hydrated from sessionStorage when returning)
  const [balls, setBalls] = useState(() => readCachedBalls(matchId))
  const [loadingBalls, setLoadingBalls] = useState(() => readCachedBalls(matchId).length === 0)
  const [simulating, setSimulating] = useState(false)
  const [actionError, setActionError] = useState('')

  // Tabs
  const [leftTab, setLeftTab] = useState('commentary') // 'commentary' | 'predict' | 'ask'
  const [rightTab, setRightTab] = useState('chat') // 'chat' | 'leaderboard'

  // Predictions
  const [myPredictions, setMyPredictions] = useState([])
  const [loadingPredictions, setLoadingPredictions] = useState(false)
  const [dismissedOverKey, setDismissedOverKey] = useState(null)
  const [predSubmitting, setPredSubmitting] = useState(false)
  const [predError, setPredError] = useState('')

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([])
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false)
  const [leaderboardError, setLeaderboardError] = useState('')

  // Playback queue so multiple missed balls step through visibly (~1s each)
  const replayQueueRef = useRef([])
  const replayTimerRef = useRef(null)

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
    }
  }, [token, navigate])

  const loadMatch = useCallback(async () => {
    if (!matchId) return
    setLoadingMatch((prev) => (prev ? true : false))
    setLoadError('')
    try {
      const data = await fetchMatches()
      const list = Array.isArray(data?.matches) ? data.matches : []
      const found = list.find((m) => m.matchId === matchId) || null
      if (!found) {
        setMatch(null)
        setLoadError(`Match '${matchId}' was not found.`)
      } else {
        setMatch(found)
      }
    } catch (err) {
      setLoadError(err.message || 'Failed to load match.')
    } finally {
      setLoadingMatch(false)
    }
  }, [matchId])

  const loadMyPredictions = useCallback(async (id) => {
    if (!id) return
    setLoadingPredictions(true)
    try {
      const data = await fetchMyPredictions(id)
      setMyPredictions(Array.isArray(data?.predictions) ? data.predictions : [])
    } catch {
      // Keep UI usable even if predictions fetch fails briefly
    } finally {
      setLoadingPredictions(false)
    }
  }, [])

  const loadLeaderboard = useCallback(async (id) => {
    if (!id) return
    setLoadingLeaderboard(true)
    setLeaderboardError('')
    try {
      const data = await fetchLeaderboard(id)
      setLeaderboard(Array.isArray(data?.leaderboard) ? data.leaderboard : [])
    } catch (err) {
      setLeaderboardError(err.message || 'Could not load leaderboard.')
    } finally {
      setLoadingLeaderboard(false)
    }
  }, [])

  useEffect(() => {
    if (!token || !matchId) return
    const cached = readCachedBalls(matchId)
    // If cached balls exist but saved seq somehow got ahead or cleared, stay consistent
    const savedSeq = readLastSeq(matchId)
    setBalls(savedSeq > 0 ? cached : [])
    setLoadingBalls(savedSeq === 0 || cached.length === 0)
    setActionError('')
    setPredError('')
    loadMatch()
    loadMyPredictions(matchId)
    loadLeaderboard(matchId)
  }, [token, matchId, loadMatch, loadMyPredictions, loadLeaderboard])

  const applyBallToUi = useCallback(
    (ball) => {
      setLoadingBalls(false)
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev
        const next = [ball, ...prev].slice(0, BALLS_CACHE_LIMIT)
        writeCachedBalls(ball.matchId, next)
        return next
      })

      setMatch((prev) => {
        if (!prev || prev.matchId !== ball.matchId) return prev
        const ms = ball.matchState
        const overJustEnded =
          ms && ms.innings === ball.innings && ms.currentOver > ball.over

        return {
          ...prev,
          innings: ms?.innings ?? ball.innings ?? prev.innings,
          target: ms ? ms.target : prev.target,
          innings1Score: ms ? ms.innings1Score : prev.innings1Score,
          battingTeam: ms?.battingTeam ?? prev.battingTeam,
          bowlingTeam: ms?.bowlingTeam ?? prev.bowlingTeam,
          currentOver: overJustEnded
            ? ball.over
            : ms?.currentOver ?? ball.over ?? prev.currentOver,
          loop: ms?.loop ?? ball.loop ?? prev.loop,
          striker: ms?.striker ?? prev.striker,
          nonStriker: ms?.nonStriker ?? prev.nonStriker,
          bowler: overJustEnded ? prev.bowler : ms?.bowler ?? prev.bowler,
          lastSeq: Math.max(prev.lastSeq || 0, ball.seq || 0),
          score: ball.scoreboard || prev.score,
        }
      })

      const ms = ball.matchState
      const overJustEnded =
        ms &&
        (ms.innings !== ball.innings ||
          ms.currentOver > ball.over ||
          ms.loop !== ball.loop)

      if (overJustEnded) {
        setTimeout(() => {
          loadMyPredictions(ball.matchId)
          loadLeaderboard(ball.matchId)
        }, 450)
      }
    },
    [loadMyPredictions, loadLeaderboard]
  )

  const flushReplayQueue = useCallback(() => {
    if (replayTimerRef.current) return
    replayTimerRef.current = setInterval(() => {
      const nextBall = replayQueueRef.current.shift()
      if (!nextBall) {
        clearInterval(replayTimerRef.current)
        replayTimerRef.current = null
        return
      }
      applyBallToUi(nextBall)
    }, 500)
  }, [applyBallToUi])

  // Clear replay timer on unmount or match change
  useEffect(() => {
    replayQueueRef.current = []
    if (replayTimerRef.current) {
      clearInterval(replayTimerRef.current)
      replayTimerRef.current = null
    }
    return () => {
      if (replayTimerRef.current) {
        clearInterval(replayTimerRef.current)
        replayTimerRef.current = null
      }
    }
  }, [matchId])

  const handleIncomingBall = useCallback(
    (ball) => {
      // If a catch-up replay is already stepping through, keep strict order in queue
      if (replayTimerRef.current || replayQueueRef.current.length > 0) {
        replayQueueRef.current.push(ball)
        flushReplayQueue()
        return
      }

      // First ball arrives immediately (0ms delay for normal live play).
      // If another ball arrives before the next second, queue it for visible 1s steps.
      applyBallToUi(ball)
      replayTimerRef.current = setInterval(() => {
        const nextBall = replayQueueRef.current.shift()
        if (!nextBall) {
          clearInterval(replayTimerRef.current)
          replayTimerRef.current = null
          return
        }
        applyBallToUi(nextBall)
      }, 500)
    },
    [applyBallToUi, flushReplayQueue]
  )

  const { status: wsStatus } = useMatchSocket(
    matchId || null,
    handleIncomingBall,
    Boolean(token && matchId)
  )

  useEffect(() => {
    if (wsStatus === 'connected' && loadingBalls) {
      const t = setTimeout(() => setLoadingBalls(false), 1200)
      return () => clearTimeout(t)
    }
  }, [wsStatus, loadingBalls])

  const latestBall = balls[0] || null

  const thisOverBalls = useMemo(() => {
    if (!match) return []
    const currentLoop = latestBall?.loop ?? match.loop
    const currentInnings = latestBall?.innings ?? match.innings
    const currentOver = latestBall?.over ?? match.currentOver
    return balls
      .filter(
        (b) =>
          b.loop === currentLoop &&
          b.innings === currentInnings &&
          b.over === currentOver
      )
      .sort((a, b) => a.seq - b.seq)
  }, [balls, match, latestBall])

  const currentLoop = latestBall?.loop ?? match?.loop ?? 1
  const currentInnings = latestBall?.innings ?? match?.innings ?? 1
  const currentOver = latestBall?.over ?? match?.currentOver ?? 1
  const maxOvers = match?.maxOvers || 20
  const legalInCurrentOver = thisOverBalls.filter((b) => b.isLegal).length
  const targetOver = currentOver + 1
  const canPredictNextOver = Boolean(match && targetOver <= maxOvers)
  const predKey = match
    ? `${match.matchId}-${currentLoop}-${currentInnings}-${targetOver}`
    : null

  const lockedPrediction = useMemo(
    () =>
      myPredictions.find(
        (p) =>
          p.loop === currentLoop &&
          p.innings === currentInnings &&
          p.over === targetOver
      ) || null,
    [myPredictions, currentLoop, currentInnings, targetOver]
  )
  const lockedBucket = lockedPrediction?.bucket || null
  const ballsLeftInOver = Math.max(1, 6 - legalInCurrentOver)

  const showQuickPredict =
    canPredictNextOver &&
    leftTab !== 'predict' &&
    dismissedOverKey !== predKey &&
    (lockedBucket !== null || legalInCurrentOver >= 3)

  const handlePredict = async (bucket) => {
    if (!match || !predKey || predSubmitting) return
    setPredSubmitting(true)
    setPredError('')
    try {
      const data = await submitPrediction(match.matchId, {
        innings: currentInnings,
        over: targetOver,
        bucket,
      })
      if (data?.prediction) {
        setMyPredictions((prev) => [data.prediction, ...prev])
      } else {
        await loadMyPredictions(match.matchId)
      }
    } catch (err) {
      setPredError(err.message || 'Could not lock prediction right now.')
    } finally {
      setPredSubmitting(false)
    }
  }

  const handleSimulate = async () => {
    if (!match || simulating) return
    setSimulating(true)
    setActionError('')
    try {
      await simulateNextBall(match.matchId)
    } catch (err) {
      setActionError(err.message || 'Failed to simulate next ball.')
    } finally {
      setSimulating(false)
    }
  }

  if (!token || !user) return null

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] flex flex-col">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-4 sm:py-5 space-y-4">
        <div className="flex items-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#DC2626] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            All matches
          </Link>
        </div>

        {loadingMatch && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#DC2626]" aria-hidden="true" />
            <span>Loading match...</span>
          </div>
        )}

        {!loadingMatch && loadError && (
          <div
            role="alert"
            className="bg-white rounded-2xl border border-rose-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 text-sm text-rose-700">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-bold">Match unavailable</div>
                <p className="text-rose-600 mt-0.5">{loadError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadMatch}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </button>
              <Link
                to="/"
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Back to Matches
              </Link>
            </div>
          </div>
        )}

        {!loadingMatch && !loadError && match && (
          <>
            {actionError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {actionError}
              </div>
            )}

            <ScoreboardCard
              match={match}
              latestBall={latestBall}
              thisOverBalls={thisOverBalls}
              isAdmin={user.role === 'admin'}
              simulating={simulating}
              onSimulate={handleSimulate}
            />

            {showQuickPredict && (
              <QuickPredictStrip
                innings={currentInnings}
                targetOver={targetOver}
                ballsLeftInOver={ballsLeftInOver}
                lockedBucket={lockedBucket}
                submitting={predSubmitting}
                error={predError}
                onSelectBucket={handlePredict}
                onDismiss={() => setDismissedOverKey(predKey)}
                onViewResults={() => setLeftTab('predict')}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div
                  role="tablist"
                  aria-label="Match feed sections"
                  className="px-3 sm:px-4 border-b border-slate-200 flex items-center gap-1 overflow-x-auto"
                >
                  {[
                    { id: 'commentary', label: 'Commentary' },
                    { id: 'predict', label: 'Predict' },
                    { id: 'ask', label: 'Ask Match' },
                  ].map((tab) => {
                    const active = leftTab === tab.id
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setLeftTab(tab.id)}
                        className={`px-3.5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                          active
                            ? 'border-[#DC2626] text-[#B91C1C]'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                {leftTab === 'commentary' && (
                  <div role="tabpanel" aria-label="Commentary">
                    <CommentaryFeed balls={balls} loading={loadingBalls} />
                  </div>
                )}

                {leftTab === 'predict' && (
                  <PredictPanel
                    currentInnings={currentInnings}
                    targetOver={targetOver}
                    canPredictNextOver={canPredictNextOver}
                    lockedBucket={lockedBucket}
                    submitting={predSubmitting}
                    error={predError}
                    predictions={myPredictions}
                    loadingPredictions={loadingPredictions}
                    onSelectBucket={handlePredict}
                    onRefresh={() => loadMyPredictions(match.matchId)}
                  />
                )}

                {leftTab === 'ask' && (
                  <div role="tabpanel" aria-label="Ask Match" className="p-6 sm:p-8 text-center space-y-2">
                    <div className="mx-auto w-10 h-10 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">Ask the Match</h2>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto">
                      Questions answered directly from stored match data. Coming right after we wire the <code className="text-[#B91C1C]">/ask</code> endpoint!
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div
                  role="tablist"
                  aria-label="Community sections"
                  className="px-3 sm:px-4 border-b border-slate-200 flex items-center gap-1"
                >
                  {[
                    { id: 'chat', label: 'Live Chat' },
                    { id: 'leaderboard', label: 'Leaderboard' },
                  ].map((tab) => {
                    const active = rightTab === tab.id
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setRightTab(tab.id)}
                        className={`px-3.5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                          active
                            ? 'border-[#DC2626] text-[#B91C1C]'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                {rightTab === 'chat' && (
                  <div role="tabpanel" aria-label="Live Chat" className="p-6 sm:p-8 text-center space-y-2 min-h-[240px] flex flex-col items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                      <MessageSquare className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">Fan Chat</h2>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Real-time moderated chat will connect here once the backend <code className="text-[#B91C1C]">/chat</code> route is built.
                    </p>
                  </div>
                )}

                {rightTab === 'leaderboard' && (
                  <LeaderboardPanel
                    rows={leaderboard}
                    loading={loadingLeaderboard}
                    error={leaderboardError}
                    currentUserId={user?.id || user?._id}
                    onRefresh={() => loadLeaderboard(match.matchId)}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
