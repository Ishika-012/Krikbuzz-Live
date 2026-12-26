import { useCallback, useEffect, useState } from 'react'
import {
  fetchVapidPublicKey,
  subscribeToPush,
  unsubscribeFromPush,
} from '../api/matches'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i)
  }
  return output
}

function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function useWicketPush(matchId) {
  const supported = isPushSupported()
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Check if browser already has an active push subscription
  useEffect(() => {
    if (!supported || !matchId) return
    let cancelled = false

    navigator.serviceWorker
      .getRegistration('/sw.js')
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) {
          setSubscribed(Boolean(sub))
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [supported, matchId])

  const toggle = useCallback(async () => {
    if (!supported || !matchId || busy) return
    setBusy(true)
    setError('')

    try {
      const registration = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()

      if (existing) {
        await unsubscribeFromPush(matchId, existing.endpoint).catch(() => {})
        await existing.unsubscribe()
        setSubscribed(false)
        return
      }

      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setError('Notification permission denied in browser settings.')
        return
      }

      const { publicKey } = await fetchVapidPublicKey()
      if (!publicKey) {
        setError('Push alerts are not configured on the server yet.')
        return
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })

      await subscribeToPush(matchId, subscription.toJSON())
      setSubscribed(true)
    } catch (err) {
      setError(err.message || 'Could not update wicket alerts.')
    } finally {
      setBusy(false)
    }
  }, [supported, matchId, busy])

  return { supported, subscribed, busy, error, toggle }
}
