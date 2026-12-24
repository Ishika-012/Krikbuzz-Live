export function getBallBadgeMeta(ball) {
  if (!ball) return { label: '•', className: 'bg-slate-200 text-slate-600' }

  if (ball.wicket || ball.outcome === 'wicket') {
    return { label: 'W', className: 'bg-[#881337] text-white' }
  }
  if (ball.outcome === 'four') {
    return { label: '4', className: 'bg-emerald-600 text-white' }
  }
  if (ball.outcome === 'six') {
    return { label: '6', className: 'bg-amber-500 text-white' }
  }
  if (ball.outcome === 'extra') {
    const label = ball.extraType === 'noball' ? 'NB' : 'WD'
    return { label, className: 'bg-violet-600 text-white' }
  }
  if (ball.outcome === 'dot' || ball.totalRuns === 0) {
    return { label: '•', className: 'bg-slate-200 text-slate-600' }
  }
  return {
    label: String(ball.totalRuns ?? ''),
    className: 'bg-sky-100 text-sky-800 border border-sky-200',
  }
}

export default function BallBadge({ ball, size = 'md' }) {
  const { label, className } = getBallBadgeMeta(ball)
  const sizeClass =
    size === 'sm' ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'

  return (
    <span
      className={`${sizeClass} ${className} rounded-full inline-flex items-center justify-center font-bold tabular-nums shrink-0`}
      aria-label={`Outcome: ${label === '•' ? 'dot ball' : label}`}
    >
      {label}
    </span>
  )
}
