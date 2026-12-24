import { Play, Pause, Loader2 } from 'lucide-react'
import BallBadge from './BallBadge'

function RatingDots({ value = 0, activeClass = 'bg-[#DC2626]' }) {
  return (
    <div className="flex items-center gap-0.5 justify-end" aria-label={`Rating ${value} out of 5`}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`w-1.5 h-1.5 rounded-full ${idx < value ? activeClass : 'bg-slate-200'}`}
        />
      ))}
    </div>
  )
}

export default function ScoreboardCard({
  match,
  latestBall,
  thisOverBalls,
  isAdmin,
  simulating,
  onSimulate,
  simulatorRunning = true,
  togglingSimulator = false,
  onToggleSimulator,
}) {
  const scoreboard = latestBall?.scoreboard || match.score || {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
  }

  const maxLegalBalls = (match.maxOvers || 20) * 6
  const ballsRemaining = Math.max(0, maxLegalBalls - (scoreboard.legalBalls || 0))
  const isSecondInnings = match.innings === 2 && match.target !== null
  const runsNeeded = isSecondInnings ? Math.max(0, match.target - (scoreboard.runs || 0)) : null

  const legalInOver = thisOverBalls.filter((b) => b.isLegal).length
  const emptySlots = Math.max(0, 6 - legalInOver)

  const latestCommentary = latestBall?.commentary || '...'

  return (
    <section
      aria-label="Live scoreboard"
      className="bg-[#EBE1D1] rounded-2xl border border-[#D6C6AE] shadow-sm overflow-hidden"
    >
      {/* Top Meta Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#E2D4BF] border-b border-[#D6C6AE] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" aria-hidden="true" />
            {match.status === 'live' ? 'LIVE' : 'FINAL'}
          </span>
          <span>{match.title || `${match.teamA} vs ${match.teamB}`}</span>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={onToggleSimulator}
                disabled={togglingSimulator}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D6C6AE] bg-[#FBF7F0] hover:bg-white disabled:opacity-60 text-slate-800 text-xs font-semibold transition cursor-pointer"
              >
                {togglingSimulator ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : simulatorRunning ? (
                  <Pause className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Play className="w-3 h-3" aria-hidden="true" />
                )}
                {simulatorRunning ? 'Pause' : 'Resume'}
              </button>

              <button
                type="button"
                onClick={onSimulate}
                disabled={simulating}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
              >
                {simulating ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                )}
                Simulate
              </button>
            </>
          )}
        </div>
      </div>

      {/* AI LIVE Commentary Ticker */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center gap-2.5 text-xs">
        <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white font-bold shrink-0">
          AI LIVE
        </span>
        <p className="text-slate-800 font-medium truncate" aria-live="polite">
          {latestCommentary}
        </p>
      </div>

      {/* Main Score Row */}
      <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-2.5 min-w-0">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
              {match.battingTeam} · Inn {match.innings}
            </span>
            <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums tracking-tight">
              {scoreboard.runs}/{scoreboard.wickets}
            </span>
            <span className="text-sm sm:text-base font-semibold text-slate-500 tabular-nums">
              ({scoreboard.overs} ov)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600 tabular-nums">
            <span>
              Run Rate:{' '}
              <strong className="text-slate-900">
                {Number(scoreboard.runRate || 0).toFixed(2)}
              </strong>
            </span>
            {isSecondInnings && match.innings1Score && (
              <span>
                1st Inn:{' '}
                <strong className="text-slate-800">
                  {match.bowlingTeam} {match.innings1Score.runs}/{match.innings1Score.wickets}
                </strong>
              </span>
            )}
            {isSecondInnings && (
              <span>
                Target: <strong className="text-[#B91C1C]">{match.target}</strong>
              </span>
            )}
            {isSecondInnings && runsNeeded !== null && (
              <span className="text-slate-800 font-semibold">
                {runsNeeded === 0
                  ? `${match.battingTeam} reached the target!`
                  : `Need ${runsNeeded} off ${ballsRemaining} ball${ballsRemaining === 1 ? '' : 's'}`}
              </span>
            )}
          </div>
        </div>

        {/* This Over */}
        <div className="flex flex-col md:items-end gap-1.5 shrink-0">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            This Over ({match.currentOver})
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {thisOverBalls.map((ball) => (
              <BallBadge key={ball.seq} ball={ball} />
            ))}
            {Array.from({ length: emptySlots }).map((_, idx) => (
              <span
                key={`empty-${idx}`}
                className="w-7 h-7 rounded-full border border-dashed border-slate-300 bg-slate-50"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Active Players Strip */}
      <div className="px-4 sm:px-5 py-3 bg-[#E5D9C7]/80 border-t border-[#D6C6AE] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div
          key={`striker-${match.striker?.name || ''}`}
          className="player-swap flex items-center justify-between bg-[#FBF7F0] px-3 py-2 rounded-xl border border-[#D6C6AE] gap-2"
        >
          <div className="min-w-0">
            <div className="text-slate-400 font-medium">Striker</div>
            <div className="font-bold text-slate-900 truncate">
              {match.striker?.name || '—'} <span className="text-[#DC2626]">*</span>
            </div>
          </div>
          <div className="shrink-0">
            <div className="text-slate-400 text-right">BAT</div>
            <RatingDots value={match.striker?.battingRating} activeClass="bg-[#DC2626]" />
          </div>
        </div>

        <div
          key={`nonstriker-${match.nonStriker?.name || ''}`}
          className="player-swap flex items-center justify-between bg-[#FBF7F0] px-3 py-2 rounded-xl border border-[#D6C6AE] gap-2"
        >
          <div className="min-w-0">
            <div className="text-slate-400 font-medium">Non-Striker</div>
            <div className="font-bold text-slate-900 truncate">
              {match.nonStriker?.name || '—'}
            </div>
          </div>
          <div className="shrink-0">
            <div className="text-slate-400 text-right">BAT</div>
            <RatingDots value={match.nonStriker?.battingRating} activeClass="bg-[#DC2626]" />
          </div>
        </div>

        <div
          key={`bowler-${match.bowler?.name || ''}`}
          className="player-swap flex items-center justify-between bg-[#FBF7F0] px-3 py-2 rounded-xl border border-[#D6C6AE] gap-2"
        >
          <div className="min-w-0">
            <div className="text-slate-400 font-medium">Bowler</div>
            <div className="font-bold text-slate-900 truncate">
              {match.bowler?.name || '—'}
            </div>
          </div>
          <div className="shrink-0">
            <div className="text-slate-400 text-right">BOWL</div>
            <RatingDots value={match.bowler?.bowlingRating} activeClass="bg-amber-500" />
          </div>
        </div>
      </div>
    </section>
  )
}
