import { Clock, Loader2, RefreshCw } from 'lucide-react'

const PREDICT_BUCKETS = [
  { id: '0-5', label: '0–5' },
  { id: '6-10', label: '6–10' },
  { id: '11+', label: '11+' },
]

export default function PredictPanel({
  currentInnings,
  targetOver,
  canPredictNextOver,
  lockedBucket,
  submitting,
  error,
  predictions,
  loadingPredictions,
  onSelectBucket,
  onRefresh,
}) {
  const scoredPredictions = predictions.filter((p) => p.status === 'scored')
  const totalPoints = scoredPredictions.reduce((sum, p) => sum + (p.points || 0), 0)

  return (
    <div role="tabpanel" aria-label="Predict" className="p-4 sm:p-5 space-y-5 h-[340px] overflow-y-auto">
      {/* Next Full Over Picker */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {canPredictNextOver
                ? `Predict Runs for Innings ${currentInnings}, Over ${targetOver}`
                : 'Final over in progress'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lock one bucket before Over {targetOver} begins. Results and points are calculated by the server after the over finishes.
            </p>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold tabular-nums shrink-0">
            {totalPoints} pts
          </span>
        </div>

        {canPredictNextOver ? (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {PREDICT_BUCKETS.map((bucket) => {
                const selected = lockedBucket === bucket.id
                return (
                  <button
                    key={bucket.id}
                    type="button"
                    disabled={submitting || Boolean(lockedBucket)}
                    onClick={() => onSelectBucket(bucket.id)}
                    className={`p-3.5 rounded-xl border text-center transition cursor-pointer disabled:cursor-not-allowed ${
                      selected
                        ? 'bg-[#FEF2F2] border-[#DC2626] ring-2 ring-[#DC2626]/20'
                        : 'bg-white border-slate-200 hover:border-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60'
                    }`}
                  >
                    <div className="text-base font-extrabold text-slate-900 tabular-nums flex items-center justify-center gap-1">
                      {submitting && !lockedBucket && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      )}
                      {bucket.label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selected ? 'Locked in' : 'runs'}
                    </div>
                  </button>
                )
              })}
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {error}
              </p>
            )}
          </>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
            Predictions reopen as soon as the next innings begins.
          </div>
        )}
      </div>

      {/* My Predictions History */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            My Predictions
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {loadingPredictions ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" aria-hidden="true" />
            Loading predictions...
          </div>
        ) : predictions.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center text-xs text-slate-500">
            No predictions yet. Pick a bucket for the next over to get started!
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2 font-semibold">Over</th>
                  <th className="px-3 py-2 font-semibold">Predicted</th>
                  <th className="px-3 py-2 font-semibold">Actual</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {predictions.map((pred) => {
                  const isScored = pred.status === 'scored'
                  const isExact = isScored && pred.points === 10
                  const isNear = isScored && pred.points === 3

                  return (
                    <tr key={pred._id || `${pred.loop}-${pred.innings}-${pred.over}`}>
                      <td className="px-3 py-2.5 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                        Inn {pred.innings} · Ov {pred.over}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {pred.bucket || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {isScored && pred.actualRuns !== null ? (
                          <>
                            <strong className="text-slate-900">{pred.actualRuns}</strong>{' '}
                            <span className="text-slate-400">({pred.actualBucket})</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {isScored ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold ${
                              isExact
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isNear
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {isExact ? 'Exact' : isNear ? 'Close' : 'Missed'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold tabular-nums whitespace-nowrap">
                        {isScored ? (
                          <span
                            className={
                              isExact
                                ? 'text-emerald-700'
                                : isNear
                                ? 'text-amber-700'
                                : 'text-slate-400'
                            }
                          >
                            {pred.points > 0 ? `+${pred.points}` : '0'}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
