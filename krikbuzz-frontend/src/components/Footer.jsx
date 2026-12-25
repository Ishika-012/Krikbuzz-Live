export default function Footer() {
  return (
    <footer className="w-full bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col items-center text-center sm:flex-row sm:justify-between gap-1.5 sm:gap-2 text-xs text-slate-500">
        <span>
          &copy; {new Date().getFullYear()}{' '}
          <span className="font-semibold text-slate-700">
            Krikbuzz<span className="text-[#DC2626]">Live</span>
          </span>
          . All rights reserved.
        </span>
        <span>Real-time scores · Predictions · AI commentary</span>
      </div>
    </footer>
  )
}
