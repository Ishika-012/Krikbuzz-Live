import { apiRequest } from './client'

export function fetchMatches() {
  return apiRequest('/api/matches')
}

export function fetchBallsSince(matchId, since = 0) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`)
}

export function simulateNextBall(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
    method: 'POST',
  })
}

export function fetchSimulatorStatus(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulator/status`)
}

export function pauseMatchSimulator(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulator/pause`, {
    method: 'POST',
  })
}

export function resumeMatchSimulator(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/simulator/resume`, {
    method: 'POST',
  })
}

export function submitPrediction(matchId, { innings, over, bucket }) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
    method: 'POST',
    body: { innings, over, bucket },
  })
}

export function fetchMyPredictions(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`)
}

export function fetchLeaderboard(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`)
}

export function fetchChatMessages(matchId, limit = 50) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat?limit=${limit}`)
}

export function sendChatMessage(matchId, text) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: { text },
  })
}

export function askMatch(matchId, question) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: { question },
  })
}

export function fetchLatestSummary(matchId) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/summary`)
}

export function fetchVapidPublicKey() {
  return apiRequest('/api/push/vapid-public-key')
}

export function subscribeToPush(matchId, subscription) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/push/subscribe`, {
    method: 'POST',
    body: { subscription },
  })
}

export function unsubscribeFromPush(matchId, endpoint) {
  return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/push/unsubscribe`, {
    method: 'POST',
    body: { endpoint },
  })
}
