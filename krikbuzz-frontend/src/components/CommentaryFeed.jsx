import BallBadge from './BallBadge'

export default function CommentaryFeed({ balls, loading }) {
  if (loading) {
    return (
      <div className="p-6 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-start gap-3 animate-pulse">
            <div className="w-8 h-4 rounded bg-slate-200" />
            <div className="w-7 h-7 rounded-full bg-slate-200 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="w-1/3 h-3 rounded bg-slate-200" />
              <div className="w-4/5 h-3.5 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!balls.length) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        No deliveries yet. As soon as the first ball is bowled, live commentary will appear here.
      </div>
    )
  }

  return (
    <div className="divide-y divide-slate-100 h-[340px] overflow-y-auto">
      {balls.map((ball, idx) => {
        const prevBall = balls[idx - 1]
        const showOverDivider =
          idx > 0 &&
          (prevBall.over !== ball.over || prevBall.innings !== ball.innings)

        const rowTint = ball.wicket
          ? 'bg-rose-50/50'
          : ball.outcome === 'six'
          ? 'bg-amber-50/50'
          : ball.outcome === 'four'
          ? 'bg-emerald-50/40'
          : 'hover:bg-slate-50/70'

        return (
          <div key={ball.seq ?? `${ball.innings}-${ball.over}-${ball.ballInOver}-${idx}`}>
            {showOverDivider && (
              <div className="px-4 py-1.5 bg-slate-50 border-y border-slate-200/70 text-xs font-semibold text-slate-500 flex items-center justify-between">
                <span>
                  End of Over {ball.over} · Innings {ball.innings}
                </span>
                {ball.scoreboard && (
                  <span className="tabular-nums font-bold text-slate-700">
                    {ball.scoreboard.runs}/{ball.scoreboard.wickets}
                  </span>
                )}
              </div>
            )}

            <div className={`px-4 py-3 flex items-start gap-3 transition ${rowTint}`}>
              <span className="w-8 pt-0.5 text-xs font-bold text-slate-500 tabular-nums shrink-0">
                {ball.overLabel}
              </span>
              <BallBadge ball={ball} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-800">
                    {ball.bowler} to {ball.batter}
                  </span>
                  {ball.commentary && (
                    <span className="px-1.5 py-0 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold">
                      AI
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-700 mt-0.5 leading-snug">
                  {ball.commentary || (
                    <span className="text-xs italic text-slate-400">...</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
