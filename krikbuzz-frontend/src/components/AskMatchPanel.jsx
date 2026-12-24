import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2, Send } from 'lucide-react'
import { askMatch } from '../api/matches'

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'How many sixes so far?',
  'Who is currently on strike?',
]

export default function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('')
  const [thread, setThread] = useState([])
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef(null)

  useEffect(() => {
    setThread([])
    setError('')
    setQuestion('')
  }, [matchId])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [thread.length, asking])

  const submitQuestion = async (raw) => {
    const q = raw.trim()
    if (!q || asking) return

    setQuestion('')
    setError('')
    setAsking(true)
    setThread((prev) => [...prev, { id: `q-${Date.now()}`, role: 'user', text: q }])

    try {
      const data = await askMatch(matchId, q)
      setThread((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'ai',
          text: data?.answer || "I can't answer that from the available match data.",
        },
      ])
    } catch (err) {
      setError(err.message || 'Could not answer right now. Please try again.')
    } finally {
      setAsking(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    submitQuestion(question)
  }

  return (
    <div role="tabpanel" aria-label="Ask Match" className="flex flex-col h-[340px]">
      {/* Quick Prompts */}
      <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto bg-white shrink-0">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking}
            onClick={() => submitQuestion(q)}
            className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:bg-[#FEF2F2] hover:border-[#FECACA] hover:text-[#B91C1C] text-xs font-medium text-slate-700 whitespace-nowrap transition cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Q&A Thread */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50/50"
      >
        {thread.length === 0 && !asking ? (
          <div className="h-full flex items-center justify-center text-center text-xs text-slate-400 px-6">
            Ask anything about the current match — answers come strictly from stored ball and player data.
          </div>
        ) : (
          thread.map((item) => (
            <div
              key={item.id}
              className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl border px-3 py-2 text-sm shadow-xs leading-snug ${
                  item.role === 'user'
                    ? 'bg-[#DC2626] border-[#B91C1C] text-white rounded-br-sm'
                    : 'bg-white border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                {item.text}
              </div>
            </div>
          ))
        )}

        {asking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DC2626]" aria-hidden="true" />
              Checking match data...
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 bg-white space-y-2 shrink-0"
      >
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 flex items-start gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            placeholder="Ask about top scorer, wickets, extras..."
            aria-label="Ask a question about the match"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            aria-label="Ask question"
            className="inline-flex items-center justify-center rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 disabled:cursor-not-allowed p-2.5 text-white transition cursor-pointer shrink-0"
          >
            {asking ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
