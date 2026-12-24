import { apiRequest } from './client'

export function loginRequest({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  })
}

export function signupRequest({ name, email, password }) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    body: { name, email, password },
  })
}
