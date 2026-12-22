'use client'

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react'
import { authApi } from '@/lib/api'
import { getAuthToken, setAuthToken, setUser, clearAuth, isAuthenticated, hasRole, getRedirectPath } from '@/lib/auth'
import type { User } from '@/types'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: RegisterRequest) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  hasRole: (roles: string | string[]) => boolean
}

interface RegisterRequest {
  email: string
  password: string
  full_name: string
  role: 'citizen' | 'officer' | 'department_admin' | 'super_admin'
  department_id?: string
  phone?: string
  preferred_language?: string
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = getAuthToken()
    if (!token) {
      setUserState(null)
      setLoading(false)
      return
    }

    try {
      const response = await authApi.getProfile()
      setUserState(response.data)
      setUser(response.data)
    } catch {
      clearAuth()
      setUserState(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    setLoading(true)
    try {
      const response = await authApi.login(email, password)
      const { access_token, user: userData } = response.data
      setAuthToken(access_token)
      setUserState(userData)
      setUser(userData)
    } finally {
      setLoading(false)
    }
  }

  const register = async (data: RegisterRequest) => {
    setLoading(true)
    try {
      const response = await authApi.register(data)
      const { access_token, user: userData } = response.data
      setAuthToken(access_token)
      setUserState(userData)
      setUser(userData)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      await authApi.logout()
    } finally {
      clearAuth()
      setUserState(null)
    }
  }

  const checkRole = (roles: string | string[]): boolean => {
    return hasRole(roles)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        hasRole: checkRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export { getRedirectPath, isAuthenticated }