import { createContext, useContext, useState, useCallback } from 'react'
import { loginRequest, signupRequest } from '../api/auth'

const TOKEN_KEY = 'krikbuzz_token'
const USER_KEY = 'krikbuzz_user'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || null)
  const [user, setUser] = useState(() => readStoredUser())

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken)
    setUser(nextUser)
    localStorage.setItem(TOKEN_KEY, nextToken)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
  }, [])

  const login = useCallback(
    async (credentials) => {
      const data = await loginRequest(credentials)
      persistSession(data.token, data.user)
      return data
    },
    [persistSession]
  )

  const signup = useCallback(
    async (payload) => {
      const data = await signupRequest(payload)
      persistSession(data.token, data.user)
      return data
    },
    [persistSession]
  )

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
