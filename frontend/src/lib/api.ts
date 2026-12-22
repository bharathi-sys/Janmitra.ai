import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { getAuthToken, clearAuth } from './auth'
import type {
  User,
  Department,
  ComplaintCategory,
  Complaint,
  AIClassification,
  AIAnalyzeResult,
  ComplaintHistory,
  ResolutionEvidence,
  Feedback,
  Notification,
  RoutingRule,
  ComplaintCluster,
  AuditLog,
  DashboardStats,
  CategoryStat,
  MonthlyTrend,
  DuplicateStats,
  RoutingStats,
  DepartmentPerformance,
  SLACompliance,
  AIInsight,
  PaginatedResponse,
  RegisterRequest,
  CreateComplaintRequest,
  UpdateComplaintRequest,
  StatusUpdateRequest,
  AssignRequest,
  ReassignRequest,
  AddNoteRequest,
  FeedbackRequest,
  CreateDepartmentRequest,
  UpdateDepartmentRequest,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  CreateRoutingRuleRequest,
  UpdateRoutingRuleRequest,
  CorrectRoutingRequest,
  StatsParams,
  CategoryListParams,
  ComplaintListParams,
  AnalyticsParams,
  UserListParams,
  NotificationListParams,
  CreateUserRequest,
  UpdateUserRequest,
  UserRole,
  LocationInput,
  DuplicateMatch,
} from '@/types'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAuthToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const reqUrl = error.config?.url || ''
    const isAuthAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register')
    if (error.response?.status === 401 && !isAuthAttempt) {
      clearAuth()
      if (!window.location.pathname.includes('login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  register: (data: RegisterRequest) =>
    api.post('/auth/register', data),
  getProfile: () => api.get<User>('/auth/profile'),
  updateProfile: (data: Partial<User>) =>
    api.put<User>('/auth/profile', data),
  logout: () => api.post('/auth/logout'),
}

export const complaintsApi = {
  list: (params?: ComplaintListParams) =>
    api.get<PaginatedResponse<Complaint>>('/complaints', { params }),
  get: (id: string) => api.get<Complaint>(`/complaints/${id}`),
  create: (data: CreateComplaintRequest) =>
    api.post<Complaint>('/complaints', data),
  update: (id: string, data: UpdateComplaintRequest) =>
    api.put<Complaint>(`/complaints/${id}`, data),
  updateStatus: (id: string, data: StatusUpdateRequest) =>
    api.patch<Complaint>(`/complaints/${id}/status`, data),
  assign: (id: string, data: AssignRequest) =>
    api.post<Complaint>(`/complaints/${id}/assign`, data),
  reassign: (id: string, data: ReassignRequest) =>
    api.post<Complaint>(`/complaints/${id}/reassign`, data),
  requestReassignment: (id: string, reason: string) =>
    api.post<Complaint>(`/complaints/${id}/request-reassignment`, { reason }),
  addEvidence: (id: string, data: FormData) =>
    api.post<ResolutionEvidence>(`/complaints/${id}/evidence`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  addNote: (id: string, data: AddNoteRequest) =>
    api.post<ComplaintHistory>(`/complaints/${id}/notes`, data),
  getHistory: (id: string) =>
    api.get<ComplaintHistory[]>(`/complaints/${id}/history`),
  getDuplicates: (id: string) =>
    api.get<DuplicateMatch[]>(`/complaints/${id}/duplicates`),
  listClusters: () =>
    api.get<ComplaintCluster[]>('/complaints/clusters'),
  confirmDuplicate: (id: string, duplicateId: string) =>
    api.post(`/complaints/${id}/duplicates/${duplicateId}/confirm`),
  rejectDuplicate: (id: string, duplicateId: string) =>
    api.post(`/complaints/${id}/duplicates/${duplicateId}/reject`),
  submitFeedback: (id: string, data: FeedbackRequest) =>
    api.post<Feedback>(`/complaints/${id}/feedback`, data),
  reopen: (id: string, reason: string) =>
    api.post<Complaint>(`/complaints/${id}/reopen`, { reason }),
  getTracking: (trackingId: string) =>
    api.get<Complaint>(`/complaints/track/${encodeURIComponent(trackingId.trim())}`),
}

export const departmentsApi = {
  list: () => api.get<Department[]>('/departments'),
  get: (id: string) => api.get<Department>(`/departments/${id}`),
  create: (data: CreateDepartmentRequest) =>
    api.post<Department>('/departments', data),
  update: (id: string, data: UpdateDepartmentRequest) =>
    api.put<Department>(`/departments/${id}`, data),
  delete: (id: string) => api.delete(`/departments/${id}`),
  getOfficers: (id: string) => api.get<User[]>(`/departments/${id}/officers`),
  getStats: (id: string, params?: StatsParams) =>
    api.get<DashboardStats>(`/departments/${id}/stats`, { params }),
}

export const categoriesApi = {
  list: (params?: CategoryListParams) =>
    api.get<ComplaintCategory[]>('/categories', { params }),
  get: (id: string) => api.get<ComplaintCategory>(`/categories/${id}`),
  create: (data: CreateCategoryRequest) =>
    api.post<ComplaintCategory>('/categories', data),
  update: (id: string, data: UpdateCategoryRequest) =>
    api.put<ComplaintCategory>(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
  getByDepartment: (departmentId: string) =>
    api.get<ComplaintCategory[]>(`/categories/department/${departmentId}`),
}

export const routingApi = {
  listRules: () => api.get<RoutingRule[]>('/routing/rules'),
  getRule: (id: string) => api.get<RoutingRule>(`/routing/rules/${id}`),
  createRule: (data: CreateRoutingRuleRequest) =>
    api.post<RoutingRule>('/routing/rules', data),
  updateRule: (id: string, data: UpdateRoutingRuleRequest) =>
    api.put<RoutingRule>(`/routing/rules/${id}`, data),
  deleteRule: (id: string) => api.delete(`/routing/rules/${id}`),
  correctRouting: (complaintId: string, data: CorrectRoutingRequest) =>
    api.post<Complaint>(`/routing/correct/${complaintId}`, data),
  getRoutingStats: () => api.get<RoutingStats>('/routing/stats'),
}

export const analyticsApi = {
  getDashboardStats: (params?: AnalyticsParams) =>
    api.get<DashboardStats>('/analytics/dashboard', { params }),
  getDepartmentPerformance: (params?: AnalyticsParams) =>
    api.get<DepartmentPerformance[]>('/analytics/department-performance', { params }),
  getCategoryDistribution: (params?: AnalyticsParams) =>
    api.get<CategoryStat[]>('/analytics/category-distribution', { params }),
  getMonthlyTrends: (params?: AnalyticsParams) =>
    api.get<MonthlyTrend[]>('/analytics/monthly-trends', { params }),
  getDuplicateStats: () => api.get<DuplicateStats>('/analytics/duplicates'),
  getRoutingStats: () => api.get<RoutingStats>('/analytics/routing'),
  getSLACompliance: (params?: AnalyticsParams) =>
    api.get<SLACompliance[]>('/analytics/sla-compliance', { params }),
  getAIInsights: (params?: AnalyticsParams) =>
    api.get<AIInsight[]>('/analytics/insights', { params }),
  getAuditLogs: (params?: { action?: string; resource_type?: string; page?: number; page_size?: number }) =>
    api.get<PaginatedResponse<AuditLog>>('/analytics/audit-logs', { params }),
  exportReport: (type: string, params?: AnalyticsParams) =>
    api.get(`/analytics/export/${type}`, { params, responseType: 'blob' }),
}

export const usersApi = {
  list: (params?: UserListParams) =>
    api.get<PaginatedResponse<User>>('/users', { params }),
  get: (id: string) => api.get<User>(`/users/${id}`),
  create: (data: CreateUserRequest) => api.post<User>('/users', data),
  update: (id: string, data: UpdateUserRequest) =>
    api.put<User>(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
  updateRole: (id: string, role: UserRole, department_id?: string) =>
    api.patch<User>(`/users/${id}/role`, { role, department_id }),
  getOfficers: (departmentId?: string) =>
    api.get<User[]>('/users/officers', { params: { department_id: departmentId } }),
}

export const notificationsApi = {
  list: (params?: NotificationListParams) =>
    api.get<PaginatedResponse<Notification>>('/notifications', { params }),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  getUnreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
}

export const aiApi = {
  analyze: (payload: {
    title?: string
    description: string
    preferred_language?: string
    latitude?: number
    longitude?: number
    ward?: string
  }) => api.post<AIAnalyzeResult>('/ai/analyze', payload),
  classify: (text: string, language?: string) =>
    api.post<AIClassification>('/ai/classify', { text, language }),
  detectLanguage: (text: string) =>
    api.post<{ language: string; language_name: string; confidence: number }>('/ai/detect-language', { text }),
  translate: (text: string, targetLanguage: string, sourceLanguage?: string) =>
    api.post<{ translated_text: string; provider: string; fallback_mode: boolean }>('/ai/translate', {
      text,
      target_language: targetLanguage,
      source_language: sourceLanguage,
    }),
  findDuplicates: (text: string, categoryId?: string, location?: LocationInput) =>
    api.post<DuplicateMatch[]>('/ai/find-duplicates', { text, category_id: categoryId, location }),
  getEmbedding: (text: string) =>
    api.post<{ embedding: number[]; dimension: number; provider: string }>('/ai/embedding', { text }),
}

export const uploadApi = {
  uploadImage: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post<{ url: string; filename: string; content_type: string; size: number }>('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  uploadDocument: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post<{ url: string; filename: string; content_type: string; size: number }>('/upload/document', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}
