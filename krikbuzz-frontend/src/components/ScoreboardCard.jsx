import { Bell, BellOff, Play, Pause, Loader2, Trophy } from 'lucide-react'
import BallBadge from './BallBadge'

const TEAM_THEME = {
  IND: { code: 'IN', bg: '#1E40AF', ring: '#BFDBFE' },
  AUS: { code: 'AU', bg: '#F59E0B', ring: '#FDE68A' },
  ENG: { code: 'EN', bg: '#BE123C', ring: '#FECDD3' },
  SA: { code: 'SA', bg: '#047857', ring: '#A7F3D0' },
  NZ: { code: 'NZ', bg: '#0F172A', ring: '#CBD5E1' },
  PAK: { code: 'PK', bg: '#15803D', ring: '#BBF7D0' },
}

function getTeamTheme(team = '') {
  const key = team.toUpperCase()
  return TEAM_THEME[key] || { code: key.slice(0, 2) || 'TM', bg: '#334155', ring: '#CBD5E1' }
}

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
  lastResult = null,
  pushSupported = false,
  pushSubscribed = false,
  pushBusy = false,
  onTogglePush,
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
  const runsInThisOver = thisOverBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0)

  const latestCommentary = latestBall?.commentary || '...'
  const battingTheme = getTeamTheme(match.battingTeam)

  return (
    <section
      aria-label="Live scoreboard"
      className="relative bg-[#EBE1D1] rounded-3xl border border-[#D6C6AE] shadow-md overflow-hidden"
    >
      {/* Centered Match Winner Overlay (vertical + horizontal center for 2s) */}
      {lastResult && (
        <div
          role="status"
          aria-live="polite"
          className="predict-slide-in absolute inset-0 z-20 bg-[#EBE1D1]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-amber-50 border-2 border-amber-300 shadow-lg rounded-2xl px-6 py-4 flex items-center gap-3 text-amber-900">
            <Trophy className="w-6 h-6 text-amber-500 shrink-0" aria-hidden="true" />
            <span className="text-base sm:text-xl font-extrabold tracking-tight">
              {lastResult}
            </span>
          </div>
        </div>
      )}
      {/* Top Meta Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#E2D4BF] border-b border-[#D6C6AE] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap font-bold text-slate-800">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" aria-hidden="true" />
            {match.status === 'live' ? 'LIVE' : 'FINAL'}
          </span>
          <span>{match.title || `${match.teamA} vs ${match.teamB}`}</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-[#FBF7F0]/90 border border-[#D6C6AE] text-slate-700 font-semibold tabular-nums">
            Inn {match.innings} of 2 · {match.maxOvers || 20} Overs
          </span>

          {pushSupported && (
            <button
              type="button"
              onClick={onTogglePush}
              disabled={pushBusy}
              aria-pressed={pushSubscribed}
              aria-label={pushSubscribed ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title={pushSubscribed ? 'Wicket alerts ON (click to turn off)' : 'Get push alerts for wickets'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-60 ${
                pushSubscribed
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#FBF7F0] border-[#D6C6AE] text-slate-700 hover:bg-white'
              }`}
            >
              {pushBusy ? (
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              ) : pushSubscribed ? (
                <Bell className="w-3 h-3 fill-current" aria-hidden="true" />
              ) : (
                <BellOff className="w-3 h-3" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {pushSubscribed ? 'Alerts On' : 'Wicket Alerts'}
              </span>
            </button>
          )}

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

      {/* Integrated AI LIVE Commentary Pill */}
      <div className="mx-4 sm:mx-5 mt-3.5 px-3.5 py-2 rounded-xl bg-[#FBF7F0] border border-[#D6C6AE]/90 flex items-center gap-2.5 text-xs shadow-xs">
        <span className="px-2 py-0.5 rounded-md bg-[#DC2626] text-white font-extrabold tracking-wide shrink-0">
          AI LIVE
        </span>
        <p className="text-slate-800 font-medium truncate" aria-live="polite">
          {latestCommentary}
        </p>
      </div>

      {/* Main Score Row (centered stacked on mobile, score left + This Over right on md+) */}
      <div className="px-4 sm:px-5 py-4 flex flex-col items-center text-center md:flex-row md:items-center md:justify-between md:text-left gap-4">
        <div className="flex flex-col items-center md:flex-row md:items-center gap-2.5 md:gap-3.5 min-w-0">
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full p-1.5 shrink-0 shadow-xs flex items-center justify-center"
            style={{ backgroundColor: battingTheme.ring }}
          >
            <span
              className="w-full h-full rounded-full text-white font-extrabold text-sm sm:text-lg flex items-center justify-center"
              style={{ backgroundColor: battingTheme.bg }}
            >
              {battingTheme.code}
            </span>
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex items-baseline justify-center md:justify-start gap-2.5 flex-wrap tabular-nums">
              <span className="text-4xl font-black text-slate-900 tracking-tight leading-none">
                {scoreboard.runs}/{scoreboard.wickets}
              </span>
              <span className="text-sm sm:text-base font-semibold text-slate-600">
                ({scoreboard.overs} ov)
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-xs font-medium text-slate-700 tabular-nums">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FBF7F0] border border-[#D6C6AE] font-semibold">
                Run Rate: <strong className="text-slate-900">{Number(scoreboard.runRate || 0).toFixed(2)}</strong>
              </span>
              <span className="font-bold text-[#B91C1C]">
                {match.battingTeam} Batting
              </span>
              {isSecondInnings && match.innings1Score && (
                <span className="text-slate-600">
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
        </div>

        {/* Grouped This Over Tray (centered under score on mobile, right side on md+) */}
        <div className="w-full md:w-auto bg-[#E2D4BF]/65 border border-[#D6C6AE] rounded-2xl px-3.5 py-2.5 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between gap-4 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <span>This Over ({match.currentOver})</span>
            <span className="tabular-nums text-slate-700">
              {runsInThisOver} run{runsInThisOver === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex items-center justify-center md:justify-start gap-1.5 flex-wrap">
            {thisOverBalls.map((ball) => (
              <BallBadge key={ball.seq} ball={ball} />
            ))}
            {Array.from({ length: emptySlots }).map((_, idx) => (
              <span
                key={`empty-${idx}`}
                className="w-7 h-7 rounded-full border border-dashed border-[#B5A287] bg-[#FBF7F0]/70"
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Active Players Strip (single 3-column row on all screens) */}
      <div className="px-3 sm:px-5 pb-4 grid grid-cols-3 gap-1.5 sm:gap-2.5 text-xs">
        <div
          key={`striker-${match.striker?.name || ''}`}
          className="player-swap flex flex-col items-center text-center sm:flex-row sm:items-center sm:justify-between sm:text-left bg-[#FBF7F0] px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[#D6C6AE] shadow-xs gap-1 sm:gap-2 min-w-0"
        >
          <div className="min-w-0 w-full sm:w-auto">
            <div className="text-[10px] sm:text-[11px] font-semibold text-[#B91C1C]">On Strike</div>
            <div className="text-[11px] sm:text-xs font-extrabold text-slate-900 truncate">
              {match.striker?.name || '—'} <span className="text-[#DC2626]">*</span>
            </div>
          </div>
          <div className="shrink-0">
            <div className="hidden sm:block text-[10px] font-bold text-slate-400 text-right">BAT</div>
            <RatingDots value={match.striker?.battingRating} activeClass="bg-[#DC2626]" />
          </div>
        </div>

        <div
          key={`nonstriker-${match.nonStriker?.name || ''}`}
          className="player-swap flex flex-col items-center text-center sm:flex-row sm:items-center sm:justify-between sm:text-left bg-[#FBF7F0] px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[#D6C6AE] shadow-xs gap-1 sm:gap-2 min-w-0"
        >
          <div className="min-w-0 w-full sm:w-auto">
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">Non-Striker</div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-900 truncate">
              {match.nonStriker?.name || '—'}
            </div>
          </div>
          <div className="shrink-0">
            <div className="hidden sm:block text-[10px] font-bold text-slate-400 text-right">BAT</div>
            <RatingDots value={match.nonStriker?.battingRating} activeClass="bg-[#DC2626]" />
          </div>
        </div>

        <div
          key={`bowler-${match.bowler?.name || ''}`}
          className="player-swap flex flex-col items-center text-center sm:flex-row sm:items-center sm:justify-between sm:text-left bg-[#FBF7F0] px-2 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[#D6C6AE] shadow-xs gap-1 sm:gap-2 min-w-0"
        >
          <div className="min-w-0 w-full sm:w-auto">
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-500">Bowler</div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-900 truncate">
              {match.bowler?.name || '—'}
            </div>
          </div>
          <div className="shrink-0">
            <div className="hidden sm:block text-[10px] font-bold text-slate-400 text-right">BOWL</div>
            <RatingDots value={match.bowler?.bowlingRating} activeClass="bg-amber-500" />
          </div>
        </div>
      </div>
    </section>
  )
}
