import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CircleHelp,
  Loader2,
  MessageSquare,
  Radio,
  RefreshCw,
  Target,
  Trophy,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import {
  fetchBallsSince,
  fetchChatMessages,
  fetchLeaderboard,
  fetchMatches,
  fetchMyPredictions,
  fetchSimulatorStatus,
  pauseMatchSimulator,
  resumeMatchSimulator,
  sendChatMessage,
  simulateNextBall,
  submitPrediction,
} from '../api/matches'
import { useMatchSocket } from '../hooks/useMatchSocket'
import Navbar from '../components/Navbar'
import ScoreboardCard from '../components/ScoreboardCard'
import QuickPredictStrip from '../components/QuickPredictStrip'
import CommentaryFeed from '../components/CommentaryFeed'
import PredictPanel from '../components/PredictPanel'
import LeaderboardPanel from '../components/LeaderboardPanel'
import ChatPanel from '../components/ChatPanel'
import AskMatchPanel from '../components/AskMatchPanel'
import Footer from '../components/Footer'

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

const RECENT_BALLS_WINDOW = 20

export default function MatchDetailPage() {
  const { id: matchId } = useParams()
  const location = useLocation()
  const initialMatch =
    location.state?.match?.matchId === matchId ? location.state.match : null
  const { user, token } = useAuth()
  const navigate = useNavigate()

  const [match, setMatch] = useState(initialMatch)
  const matchRef = useRef(initialMatch)
  matchRef.current = match
  const [loadingMatch, setLoadingMatch] = useState(!initialMatch)
  const [loadError, setLoadError] = useState('')

  // Live balls for this match (always boots directly at LIVE with the last ~20 balls)
  const [balls, setBalls] = useState([])
  const [loadingBalls, setLoadingBalls] = useState(true)
  const [wsReadySeq, setWsReadySeq] = useState(null)
  const [simulating, setSimulating] = useState(false)
  const [simulatorRunning, setSimulatorRunning] = useState(true)
  const [togglingSimulator, setTogglingSimulator] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const lastResultTimerRef = useRef(null)
  const [actionError, setActionError] = useState('')

  // Tabs
  const [leftTab, setLeftTab] = useState('commentary') // 'commentary' | 'predict' | 'leaderboard' | 'ask'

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

  // Live Chat
  const [chatMessages, setChatMessages] = useState([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [chatError, setChatError] = useState('')
  const [chatSendError, setChatSendError] = useState('')
  const [chatSending, setChatSending] = useState(false)

  // Playback queue so multiple missed balls step through visibly (~500ms each)
  const replayQueueRef = useRef([])
  const replayTimerRef = useRef(null)
  const [isCatchingUp, setIsCatchingUp] = useState(false)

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
        // Boot straight to LIVE with only the recent ~20 balls (never replay 9,000+ historical balls)
        const latestSeq = Number(found.lastSeq || 0)
        const since = Math.max(0, latestSeq - RECENT_BALLS_WINDOW)
        try {
          const ballsData = await fetchBallsSince(matchId, since)
          const recent = Array.isArray(ballsData?.balls) ? ballsData.balls : []
          const newestFirst = [...recent].reverse()
          setBalls(newestFirst)
          const highestSeq =
            recent.length > 0 ? recent[recent.length - 1].seq : latestSeq
          setWsReadySeq(highestSeq)
        } catch {
          setWsReadySeq(latestSeq)
        } finally {
          setLoadingBalls(false)
        }
      }
    } catch (err) {
      setLoadError(err.message || 'Failed to load match.')
      setLoadingBalls(false)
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

  const loadChatMessages = useCallback(async (id) => {
    if (!id) return
    setLoadingChat(true)
    setChatError('')
    try {
      const data = await fetchChatMessages(id)
      setChatMessages(Array.isArray(data?.messages) ? data.messages : [])
    } catch (err) {
      setChatError(err.message || 'Could not load chat messages.')
    } finally {
      setLoadingChat(false)
    }
  }, [])

  useEffect(() => {
    if (!token || !matchId) return
    setBalls([])
    setLoadingBalls(true)
    setWsReadySeq(null)
    setActionError('')
    setPredError('')
    setChatSendError('')
    loadMatch()
    loadMyPredictions(matchId)
    loadLeaderboard(matchId)
    loadChatMessages(matchId)
    if (user?.role === 'admin') {
      fetchSimulatorStatus(matchId)
        .then((data) => {
          if (typeof data?.running === 'boolean') {
            setSimulatorRunning(data.running)
          }
        })
        .catch(() => {})
    }
  }, [token, matchId, user?.role, loadMatch, loadMyPredictions, loadLeaderboard, loadChatMessages])

  const applyBallToUi = useCallback(
    (ball) => {
      setLoadingBalls(false)
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev
        const next = [ball, ...prev].slice(0, BALLS_CACHE_LIMIT)
        writeCachedBalls(ball.matchId, next)
        return next
      })

      const ms = ball.matchState
      const prevMatch = matchRef.current

      // Bulletproof winner detection when Innings 2 ends (outside setMatch updater)
      if (ms?.lastResult || (ball.innings === 2 && ms?.innings === 1)) {
        let resultText = ms?.lastResult || null
        if (!resultText && prevMatch && prevMatch.target !== null && ball.scoreboard) {
          const finalRuns = ball.scoreboard.runs || 0
          const finalWickets = ball.scoreboard.wickets || 0
          if (finalRuns >= prevMatch.target) {
            const wicketsLeft = Math.max(0, 10 - finalWickets)
            resultText = `${prevMatch.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}!`
          } else if (finalRuns === prevMatch.target - 1) {
            resultText = 'Match Tied!'
          } else {
            const runsShort = prevMatch.target - 1 - finalRuns
            resultText = `${prevMatch.bowlingTeam} won by ${runsShort} run${runsShort === 1 ? '' : 's'}!`
          }
        }
        if (resultText) {
          setLastResult(resultText)
          if (lastResultTimerRef.current) clearTimeout(lastResultTimerRef.current)
          lastResultTimerRef.current = setTimeout(() => {
            setLastResult(null)
          }, 3500)
        }
      }

      setMatch((prev) => {
        if (!prev || prev.matchId !== ball.matchId) return prev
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
        setIsCatchingUp(false)
        return
      }
      applyBallToUi(nextBall)
    }, 500)
  }, [applyBallToUi])

  // Clear replay timer on unmount or match change
  useEffect(() => {
    replayQueueRef.current = []
    setIsCatchingUp(false)
    if (replayTimerRef.current) {
      clearInterval(replayTimerRef.current)
      replayTimerRef.current = null
    }
    return () => {
      if (replayTimerRef.current) {
        clearInterval(replayTimerRef.current)
        replayTimerRef.current = null
      }
      if (lastResultTimerRef.current) {
        clearTimeout(lastResultTimerRef.current)
        lastResultTimerRef.current = null
      }
    }
  }, [matchId])

  const handleIncomingBall = useCallback(
    (ball) => {
      // If a catch-up replay is already stepping through, keep strict order in queue
      if (replayTimerRef.current || replayQueueRef.current.length > 0) {
        replayQueueRef.current.push(ball)
        setIsCatchingUp(true)
        flushReplayQueue()
        return
      }

      // First ball arrives immediately (0ms delay for normal live play).
      // If another ball arrives before the next half-second, queue it for visible steps.
      applyBallToUi(ball)
      replayTimerRef.current = setInterval(() => {
        const nextBall = replayQueueRef.current.shift()
        if (!nextBall) {
          clearInterval(replayTimerRef.current)
          replayTimerRef.current = null
          setIsCatchingUp(false)
          return
        }
        applyBallToUi(nextBall)
      }, 500)
    },
    [applyBallToUi, flushReplayQueue]
  )

  const handleIncomingChat = useCallback((chatMsg) => {
    setChatMessages((prev) => {
      if (chatMsg._id && prev.some((m) => m._id === chatMsg._id)) return prev
      return [...prev, chatMsg].slice(-100)
    })
  }, [])

  const handleIncomingCommentary = useCallback((event) => {
    if (!event || typeof event.seq !== 'number' || !event.commentary) return

    // Update any queued replay ball not yet shown
    const queued = replayQueueRef.current.find((b) => b.seq === event.seq)
    if (queued) {
      queued.commentary = event.commentary
    }

    // Update already-rendered ball list & cache
    setBalls((prev) => {
      let changed = false
      const next = prev.map((b) => {
        if (b.seq !== event.seq) return b
        changed = true
        return { ...b, commentary: event.commentary }
      })
      if (changed) {
        writeCachedBalls(event.matchId, next)
      }
      return changed ? next : prev
    })
  }, [])

  const handleSimulatorStatus = useCallback((event) => {
    if (typeof event?.running === 'boolean') {
      setSimulatorRunning(event.running)
    }
  }, [])

  const { status: wsStatus } = useMatchSocket(
    matchId || null,
    handleIncomingBall,
    Boolean(token && matchId && wsReadySeq !== null),
    handleIncomingChat,
    handleIncomingCommentary,
    handleSimulatorStatus,
    wsReadySeq ?? 0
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

  const handleSendChat = async (text) => {
    if (!match || chatSending) return false
    setChatSending(true)
    setChatSendError('')

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const optimisticMsg = {
      _id: tempId,
      matchId: match.matchId,
      userId: user?.id || user?._id,
      userName: user?.name || 'You',
      text,
      createdAt: new Date().toISOString(),
    }

    setChatMessages((prev) => [...prev, optimisticMsg].slice(-100))

    try {
      const data = await sendChatMessage(match.matchId, text)
      if (data?.message) {
        setChatMessages((prev) => {
          const withoutTemp = prev.filter((m) => m._id !== tempId)
          if (withoutTemp.some((m) => m._id === data.message._id)) return withoutTemp
          return [...withoutTemp, data.message].slice(-100)
        })
      }
      return true
    } catch (err) {
      setChatMessages((prev) => prev.filter((m) => m._id !== tempId))
      setChatSendError(err.message || 'Could not send message.')
      return false
    } finally {
      setChatSending(false)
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

  const handleToggleSimulator = async () => {
    if (!match || togglingSimulator) return
    setTogglingSimulator(true)
    setActionError('')
    try {
      const data = simulatorRunning
        ? await pauseMatchSimulator(match.matchId)
        : await resumeMatchSimulator(match.matchId)
      if (typeof data?.running === 'boolean') {
        setSimulatorRunning(data.running)
      }
    } catch (err) {
      setActionError(err.message || 'Failed to update simulator state.')
    } finally {
      setTogglingSimulator(false)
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
              simulatorRunning={simulatorRunning}
              togglingSimulator={togglingSimulator}
              onToggleSimulator={handleToggleSimulator}
              lastResult={lastResult}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column */}
              <div className="lg:col-span-7 space-y-4">
                {showQuickPredict && (
                  <QuickPredictStrip
                    innings={currentInnings}
                    targetOver={targetOver}
                    ballsLeftInOver={ballsLeftInOver}
                    lockedBucket={lockedBucket}
                    submitting={predSubmitting || isCatchingUp}
                    error={predError}
                    onSelectBucket={handlePredict}
                    onDismiss={() => setDismissedOverKey(predKey)}
                    onViewResults={() => setLeftTab('predict')}
                  />
                )}

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div
                  role="tablist"
                  aria-label="Match feed sections"
                  className="border-b border-slate-200 grid grid-cols-5 lg:grid-cols-4"
                >
                  {[
                    { id: 'commentary', label: 'Commentary', shortLabel: 'Live', Icon: Radio, iconColor: 'text-[#DC2626]' },
                    { id: 'predict', label: 'Predict', shortLabel: 'Predict', Icon: Target, iconColor: 'text-emerald-600' },
                    { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Ranks', Icon: Trophy, iconColor: 'text-amber-500' },
                    { id: 'ask', label: 'Ask Match', shortLabel: 'Ask', Icon: CircleHelp, iconColor: 'text-blue-600' },
                    { id: 'chat', label: 'Live Chat', shortLabel: 'Chat', Icon: MessageSquare, iconColor: 'text-[#1B5E3C]', mobileOnly: true },
                  ].map(({ id, label, shortLabel, Icon, iconColor, mobileOnly }) => {
                    const active = leftTab === id
                    return (
                      <button
                        key={id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setLeftTab(id)}
                        className={`${
                          mobileOnly ? 'lg:hidden' : ''
                        } flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-2 sm:py-3 border-b-2 text-[10px] sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                          active
                            ? 'border-[#DC2626] text-[#B91C1C]'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? iconColor : `${iconColor} opacity-80`}`}
                          aria-hidden="true"
                        />
                        <span className="sm:hidden leading-tight">{shortLabel}</span>
                        <span className="hidden sm:inline">{label}</span>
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
                    submitting={predSubmitting || isCatchingUp}
                    error={predError}
                    predictions={myPredictions}
                    loadingPredictions={loadingPredictions}
                    onSelectBucket={handlePredict}
                    onRefresh={() => loadMyPredictions(match.matchId)}
                  />
                )}

                {leftTab === 'leaderboard' && (
                  <LeaderboardPanel
                    rows={leaderboard}
                    loading={loadingLeaderboard}
                    error={leaderboardError}
                    currentUserId={user?.id || user?._id}
                    onRefresh={() => loadLeaderboard(match.matchId)}
                  />
                )}

                {leftTab === 'ask' && (
                  <AskMatchPanel matchId={match.matchId} />
                )}

                {leftTab === 'chat' && (
                  <div className="lg:hidden">
                    <ChatPanel
                      messages={chatMessages}
                      loading={loadingChat}
                      error={chatError}
                      sendError={chatSendError}
                      sending={chatSending}
                      disabled={isCatchingUp}
                      currentUserId={user?.id || user?._id}
                      onSend={handleSendChat}
                    />
                  </div>
                )}
                </div>
              </div>

              {/* Right Column: Dedicated Live Chat (desktop only; mobile uses the Chat tab above) */}
              <div className="hidden lg:block lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#B91C1C]">Live Chat</h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                    Realtime
                  </span>
                </div>

                <ChatPanel
                  messages={chatMessages}
                  loading={loadingChat}
                  error={chatError}
                  sendError={chatSendError}
                  sending={chatSending}
                  disabled={isCatchingUp}
                  currentUserId={user?.id || user?._id}
                  onSend={handleSendChat}
                />
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}
