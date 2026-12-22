import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function generateTrackingId(): string {
  const prefix = 'JAN'
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}-${random}`
}

export function getPriorityColor(priority: string): string {
  switch (priority.toLowerCase()) {
    case 'critical':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'high':
      return 'bg-orange-100 text-orange-800 border-orange-200'
    case 'medium':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'low':
      return 'bg-green-100 text-green-800 border-green-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

export function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'submitted':
      return 'bg-blue-100 text-blue-800 border-blue-200'
    case 'ai_processing':
      return 'bg-purple-100 text-purple-800 border-purple-200'
    case 'classified':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200'
    case 'assigned':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200'
    case 'acknowledged':
      return 'bg-teal-100 text-teal-800 border-teal-200'
    case 'in_progress':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'resolved':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'citizen_feedback':
      return 'bg-pink-100 text-pink-800 border-pink-200'
    case 'rejected':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'reassigned':
      return 'bg-orange-100 text-orange-800 border-orange-200'
    case 'reopened':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length) + '...'
}