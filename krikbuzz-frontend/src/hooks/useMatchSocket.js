import { useEffect, useRef, useState } from 'react'

function buildWsUrl(matchId, since) {
  const explicitBase = import.meta.env.VITE_WS_URL
  if (explicitBase) {
    const clean = explicitBase.replace(/\/$/, '')
    return `${clean}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`
}

function getSeqStorageKey(matchId) {
  return `krikbuzz_last_seq_${matchId}`
}

export function readLastSeq(matchId) {
  if (!matchId) return 0
  try {
    const raw = sessionStorage.getItem(getSeqStorageKey(matchId))
    const num = Number(raw)
    return Number.isFinite(num) && num >= 0 ? num : 0
  } catch {
    return 0
  }
}

function writeLastSeq(matchId, seq) {
  if (!matchId || !Number.isFinite(seq) || seq < 0) return
  try {
    sessionStorage.setItem(getSeqStorageKey(matchId), String(seq))
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function useMatchSocket(
  matchId,
  onBall,
  enabled = true,
  onChat = null,
  onCommentary = null,
  onSimulatorStatus = null,
  initialSeq = 0,
  onSummary = null
) {
  const [status, setStatus] = useState('disconnected') // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
  const lastSeqRef = useRef(initialSeq || 0)
  const onBallRef = useRef(onBall)
  const onChatRef = useRef(onChat)
  const onCommentaryRef = useRef(onCommentary)
  const onSimulatorStatusRef = useRef(onSimulatorStatus)
  const onSummaryRef = useRef(onSummary)
  onBallRef.current = onBall
  onChatRef.current = onChat
  onCommentaryRef.current = onCommentary
  onSimulatorStatusRef.current = onSimulatorStatus
  onSummaryRef.current = onSummary

  // Sync ref whenever initialSeq is initialized for a match
  useEffect(() => {
    lastSeqRef.current = initialSeq || 0
  }, [matchId, initialSeq])

  useEffect(() => {
    if (!enabled || !matchId) {
      setStatus('disconnected')
      return
    }

    let ws = null
    let reconnectTimer = null
    let cancelled = false
    let attempt = 0

    const connect = () => {
      if (cancelled) return
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting')

      const url = buildWsUrl(matchId, lastSeqRef.current)
      ws = new WebSocket(url)

      ws.onopen = () => {
        if (cancelled) return
        attempt = 0
        setStatus('connected')
      }

      ws.onmessage = (event) => {
        if (cancelled) return
        try {
          const payload = JSON.parse(event.data)
          if (payload.type === 'ball') {
            if (typeof payload.seq === 'number') {
              if (payload.seq <= lastSeqRef.current) return
              lastSeqRef.current = payload.seq
            }
            onBallRef.current?.(payload)
          } else if (payload.type === 'chat') {
            onChatRef.current?.(payload)
          } else if (payload.type === 'commentary') {
            onCommentaryRef.current?.(payload)
          } else if (payload.type === 'simulator_status') {
            onSimulatorStatusRef.current?.(payload)
          } else if (payload.type === 'innings_summary') {
            onSummaryRef.current?.(payload)
          }
        } catch {
          // Ignore malformed payloads
        }
      }

      ws.onerror = () => {
        ws?.close()
      }

      ws.onclose = () => {
        if (cancelled) return
        attempt += 1
        setStatus('reconnecting')
        const delay = Math.min(1000 * Math.pow(1.5, attempt - 1), 8000)
        reconnectTimer = setTimeout(connect, delay)
      }
    }

    connect()

    return () => {
      cancelled = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close()
      }
    }
  }, [matchId, enabled])

  return { status, lastSeqRef }
}
