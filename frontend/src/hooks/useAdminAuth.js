import { useCallback } from 'react'
import { create } from 'zustand'

const TOKEN_KEY = 'le_admin_token'
const EMAIL_KEY = 'le_admin_email'

export function getAdminToken() {
  return useAdminAuthStore.getState().token || (typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null)
}

export const useAdminAuthStore = create((set) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null,
  email: typeof window !== 'undefined' ? localStorage.getItem(EMAIL_KEY) : null,
  loading: false,
  error: null,

  setAdminSession: (token, email) => {
    try {
      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(EMAIL_KEY, email)
    } catch (e) {
      console.warn('Admin storage set error:', e)
    }
    set({ token, email, error: null, loading: false })
  },

  clearAdminSession: () => {
    try {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(EMAIL_KEY)
    } catch (e) {
      console.warn('Admin storage clear error:', e)
    }
    set({ token: null, email: null, error: null, loading: false })
  },

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}))

/**
 * Shared reactive Admin authentication hook.
 * Synchronizes admin session state across Login, Navbar, App, and AdminDashboard.
 */
export function useAdminAuth() {
  const token = useAdminAuthStore((state) => state.token)
  const email = useAdminAuthStore((state) => state.email)
  const loading = useAdminAuthStore((state) => state.loading)
  const error = useAdminAuthStore((state) => state.error)
  const setAdminSession = useAdminAuthStore((state) => state.setAdminSession)
  const clearAdminSession = useAdminAuthStore((state) => state.clearAdminSession)
  const setLoading = useAdminAuthStore((state) => state.setLoading)
  const setError = useAdminAuthStore((state) => state.setError)

  const login = useCallback(
    async (emailInput, password) => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailInput, password }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.token) {
          throw new Error(data.error || data.message || 'Invalid admin credentials')
        }
        setAdminSession(data.token, data.email)
        return true
      } catch (err) {
        setError(err.message)
        return false
      } finally {
        setLoading(false)
      }
    },
    [setAdminSession, setError, setLoading]
  )

  const logout = useCallback(() => {
    clearAdminSession()
  }, [clearAdminSession])

  const clearError = useCallback(() => {
    setError(null)
  }, [setError])

  const exchangeCustomerToken = useCallback(
    async (customerAccessToken) => {
      try {
        const res = await fetch('/api/admin/exchange-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customerAccessToken }),
        })
        const data = await res.json()
        if (res.ok && data.success && data.token) {
          setAdminSession(data.token, data.email)
          return true
        }
        return false
      } catch (err) {
        console.error('Failed to exchange token:', err)
        return false
      }
    },
    [setAdminSession]
  )

  return {
    token,
    email,
    isAuthenticated: Boolean(token),
    loading,
    error,
    login,
    logout,
    clearError,
    exchangeCustomerToken,
  }
}
