import { AlertCircle, Loader2, Medal, RefreshCw } from 'lucide-react'

export default function LeaderboardPanel({
  rows,
  loading,
  error,
  currentUserId,
  onRefresh,
}) {
  return (
    <div role="tabpanel" aria-label="Leaderboard" className="p-4 space-y-3 h-[340px] flex flex-col">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Top Fans
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" aria-hidden="true" />
          Loading leaderboard...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{error}</span>
          </span>
          <button
            type="button"
            onClick={onRefresh}
            className="font-bold underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center text-xs text-slate-500">
          No scored predictions yet. Lock a prediction for the next over to appear here!
        </div>
      ) : (
        <div className="space-y-2 flex-1 overflow-y-auto">
          {rows.map((row) => {
            const isMe = currentUserId && row.userId === currentUserId
            const rankStyle =
              row.rank === 1
                ? 'bg-amber-100 text-amber-800 border-amber-200'
                : row.rank === 2
                ? 'bg-slate-200 text-slate-700 border-slate-300'
                : row.rank === 3
                ? 'bg-orange-100 text-orange-800 border-orange-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'

            const medalColor =
              row.rank === 1
                ? 'text-amber-500'
                : row.rank === 2
                ? 'text-slate-400'
                : row.rank === 3
                ? 'text-orange-600'
                : ''

            return (
              <div
                key={row.userId}
                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border ${
                  isMe
                    ? 'bg-[#FEF2F2] border-[#FECACA]'
                    : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-label={`Rank ${row.rank}`}
                    className={`w-7 h-7 rounded-full border text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${rankStyle}`}
                  >
                    {row.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {row.name}
                      {isMe && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[#B91C1C]">
                          (You)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {row.totalPredictions} picks · {row.exactHits} exact · {row.nearHits} close
                    </div>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#B91C1C] tabular-nums shrink-0">
                  {row.rank <= 3 && (
                    <Medal
                      className={`w-4 h-4 ${medalColor}`}
                      aria-label={
                        row.rank === 1
                          ? 'Gold medal'
                          : row.rank === 2
                          ? 'Silver medal'
                          : 'Bronze medal'
                      }
                    />
                  )}
                  {row.points} pts
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
