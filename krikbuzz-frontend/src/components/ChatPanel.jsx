import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2, Send } from 'lucide-react'

function formatTime(isoString) {
  if (!isoString) return ''
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function ChatPanel({
  messages,
  loading,
  error,
  sendError,
  sending,
  disabled = false,
  currentUserId,
  onSend,
}) {
  const [text, setText] = useState('')
  const listRef = useRef(null)

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages.length])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || sending || disabled) return
    setText('')
    const ok = await onSend(trimmed)
    if (!ok) {
      setText(trimmed)
    }
  }

  return (
    <div role="tabpanel" aria-label="Live Chat" className="flex flex-col h-[340px]">
      {/* Messages List */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50/50"
      >
        {loading && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" aria-hidden="true" />
            Loading chat...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-xs text-slate-400 px-6">
            No messages yet. Say hi and cheer for your team!
          </div>
        ) : (
          messages.map((msg) => {
            const msgUserId = msg.userId ? String(msg.userId) : ''
            const isMine = Boolean(currentUserId && msgUserId === String(currentUserId))

            return (
              <div
                key={msg._id || `${msgUserId}-${msg.createdAt}-${msg.text}`}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl border px-3 py-2 text-sm shadow-xs ${
                    isMine
                      ? 'bg-[#1B5E3C] border-[#14472E] text-white rounded-br-sm'
                      : 'bg-[#DCEEE3] border-[#B8DAC5] text-slate-900 rounded-bl-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[11px] mb-0.5">
                    <span
                      className={`font-bold truncate ${
                        isMine ? 'text-emerald-50' : 'text-slate-900'
                      }`}
                    >
                      {isMine ? 'You' : msg.userName || 'Fan'}
                    </span>
                    <span
                      className={`tabular-nums shrink-0 ${
                        isMine ? 'text-emerald-100/80' : 'text-slate-600'
                      }`}
                    >
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p
                    className={`leading-snug break-words whitespace-pre-wrap ${
                      isMine ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {msg.text}
                  </p>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 bg-white space-y-2"
      >
        {sendError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 flex items-start gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{sendError}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            disabled={disabled}
            placeholder={disabled ? 'Catching up live balls...' : 'Write a message...'}
            aria-label="Chat message"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
          />
          <button
            type="submit"
            disabled={sending || disabled || !text.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 disabled:cursor-not-allowed p-2.5 text-white transition cursor-pointer shrink-0"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>AI-moderated · Max 5 messages / 10s</span>
          <span className="tabular-nums">{text.length}/300</span>
        </div>
      </form>
    </div>
  )
}
