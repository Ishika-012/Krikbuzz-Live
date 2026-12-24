import { X, CheckCircle2, Loader2 } from 'lucide-react'

const BUCKETS = [
  { id: '0-5', label: '0–5' },
  { id: '6-10', label: '6–10' },
  { id: '11+', label: '11+' },
]

export default function QuickPredictStrip({
  innings,
  targetOver,
  ballsLeftInOver,
  lockedBucket,
  submitting,
  error,
  onSelectBucket,
  onDismiss,
  onViewResults,
}) {
  if (lockedBucket) {
    return (
      <div className="predict-slide-in bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          Locked: {lockedBucket} runs for Innings {innings}, Over {targetOver}
        </span>
        <button
          type="button"
          onClick={onViewResults}
          className="font-bold text-emerald-700 hover:underline cursor-pointer"
        >
          View in Predict &rarr;
        </button>
      </div>
    )
  }

  return (
    <section
      aria-label={`Predict runs for Over ${targetOver}`}
      className="predict-slide-in bg-white border border-[#FECACA] rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3"
    >
      <div className="flex items-start justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
            OVER {targetOver}
          </span>
          <span className="font-semibold text-slate-800">
            Predict runs in Over {targetOver}{' '}
            <span className="text-slate-500 font-normal">
              (locks in {ballsLeftInOver} ball{ballsLeftInOver === 1 ? '' : 's'})
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss prediction prompt"
          className="p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        {BUCKETS.map((bucket) => (
          <button
            key={bucket.id}
            type="button"
            disabled={submitting}
            onClick={() => onSelectBucket(bucket.id)}
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60 text-center transition cursor-pointer"
          >
            <div className="font-extrabold text-sm text-slate-900 tabular-nums flex items-center justify-center gap-1">
              {submitting && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
              {bucket.label}
            </div>
            <div className="text-slate-500 mt-0.5">runs</div>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </section>
  )
}
