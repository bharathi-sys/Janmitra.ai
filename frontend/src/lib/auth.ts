const TOKEN_KEY = 'janmitra_token'
const USER_KEY = 'janmitra_user'

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getUser(): User | null {
  const userStr = localStorage.getItem(USER_KEY)
  if (!userStr) return null
  try {
    return JSON.parse(userStr)
  } catch {
    return null
  }
}

export function setUser(user: User): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function isAuthenticated(): boolean {
  return !!getAuthToken()
}

export function hasRole(roles: string | string[]): boolean {
  const user = getUser()
  if (!user) return false
  const roleArray = Array.isArray(roles) ? roles : [roles]
  return roleArray.includes(user.role)
}

export function getRedirectPath(role: string): string {
  switch (role) {
    case 'citizen':
      return '/citizen/dashboard'
    case 'officer':
      return '/officer/dashboard'
    case 'department_admin':
      return '/admin/department/dashboard'
    case 'super_admin':
      return '/admin/super/dashboard'
    default:
      return '/login'
  }
}

import type { User } from '@/types'