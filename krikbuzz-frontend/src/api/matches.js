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
