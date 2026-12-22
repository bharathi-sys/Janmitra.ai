export type UserRole = 'citizen' | 'officer' | 'department_admin' | 'super_admin'

export interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  department_id?: string | null
  phone?: string | null
  preferred_language: string
  avatar_url?: string | null
  is_active?: boolean
  is_verified?: boolean
  last_login?: string | null
  created_at: string
  updated_at: string
  // Officer workload extensions returned by /departments/:id/officers
  assigned_count?: number
  active_count?: number
  resolved_count?: number
  overdue_count?: number
  avg_resolution_hours?: number
}

export interface Department {
  id: string
  name: string
  code: string
  description?: string | null
  head_officer_id?: string | null
  contact_email: string
  contact_phone?: string | null
  address?: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ComplaintCategory {
  id: string
  name: string
  code: string
  description?: string | null
  department_id: string
  keywords: string[]
  sla_hours: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ComplaintStatus =
  | 'submitted'
  | 'ai_processing'
  | 'classified'
  | 'assigned'
  | 'acknowledged'
  | 'in_progress'
  | 'resolved'
  | 'citizen_feedback'
  | 'rejected'
  | 'reassigned'
  | 'reopened'

export type ComplaintPriority = 'critical' | 'high' | 'medium' | 'low'

export interface AIClassification {
  category: string
  department: string
  predicted_department?: string
  priority: ComplaintPriority
  keywords: string[]
  problem_description: string
  location?: string | null
  urgency: string
  confidence: number
  reasoning: string
  priority_explanation?: string
  requires_human_review?: boolean
  detected_language?: string
  language_name?: string
  language_confidence?: number
  translated_text?: string
  routing_confidence?: number
  routing_reasoning?: string
  duplicate_count?: number
  providers?: {
    translation?: string
    classification?: string
    embedding?: string
  }
  fallback_mode?: boolean
}

export interface DuplicateMatch {
  id?: string
  complaint_id: string
  tracking_id: string
  title: string
  description?: string
  similarity_score: number
  semantic_score?: number
  category_name?: string
  department_name?: string
  location_address?: string | null
  ward?: string | null
  distance_km?: number | null
  created_at: string
  status: string
  cluster_id?: string | null
}

export interface AIAnalyzeResult extends AIClassification {
  category_id?: string | null
  department_id?: string | null
  original_text: string
  duplicates: DuplicateMatch[]
}

export interface ComplaintHistory {
  id: string
  complaint_id: string
  changed_by: string
  field_changed: string
  old_value?: string | null
  new_value?: string | null
  action: string
  notes?: string | null
  created_at: string
  changed_by_user?: {
    id: string
    full_name: string
    role?: string
  } | null
}

export interface ResolutionEvidence {
  id: string
  complaint_id: string
  uploaded_by: string
  file_url: string
  file_type: string
  description?: string | null
  created_at: string
  uploaded_by_user?: {
    id: string
    full_name: string
  } | null
}

export interface Feedback {
  id: string
  complaint_id: string
  citizen_id: string
  rating: number
  comments?: string | null
  created_at: string
}

export interface Complaint {
  id: string
  tracking_id: string
  citizen_id: string
  category_id: string
  department_id?: string | null
  title: string
  description: string
  original_description: string
  language: string
  translated_description?: string | null
  location_address?: string | null
  latitude?: number | null
  longitude?: number | null
  ward?: string | null
  zone?: string | null
  image_urls?: string[]
  priority: ComplaintPriority
  status: ComplaintStatus
  ai_classification?: AIClassification | null
  duplicate_of?: string | null
  duplicate_confirmed?: boolean | null
  cluster_id?: string | null
  similarity_score?: number | null
  assigned_officer_id?: string | null
  reassignment_requested?: boolean
  reassignment_reason?: string | null
  routing_confidence?: number | null
  original_predicted_department_id?: string | null
  original_predicted_department?: { id: string; name: string; code: string } | null
  routing_corrected_by?: string | null
  routing_correction_reason?: string | null
  routing_corrected_at?: string | null
  rejection_reason?: string | null
  reopen_reason?: string | null
  sla_deadline?: string | null
  resolved_at?: string | null
  is_overdue?: boolean
  created_at: string
  updated_at: string
  citizen?: User | null
  category?: ComplaintCategory | null
  department?: Department | null
  assigned_officer?: User | null
  history?: ComplaintHistory[]
  evidence?: ResolutionEvidence[]
  feedback?: Feedback | null
  duplicate_matches?: DuplicateMatch[]
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  related_complaint_id?: string | null
  is_read: boolean
  created_at: string
}

export interface RoutingRule {
  id: string
  category_id: string
  department_id: string
  priority: number
  conditions?: Record<string, any> | null
  is_active: boolean
  category_name?: string | null
  category_code?: string | null
  department_name?: string | null
  department_code?: string | null
  created_at: string
  updated_at: string
}

export interface ComplaintCluster {
  id: string
  representative_complaint_id: string
  representative_tracking_id?: string | null
  representative_title?: string | null
  category_id: string
  category_name?: string
  department_id?: string | null
  department_name?: string
  complaint_count: number
  location_cluster?: string | null
  summary?: string | null
  created_at: string
  updated_at: string
  complaints?: Array<{
    id: string
    tracking_id: string
    title: string
    status: string
    priority: string
    ward?: string | null
    similarity_score?: number | null
    duplicate_confirmed?: boolean | null
    created_at: string
  }>
}

export interface AuditLog {
  id: string
  user_id?: string | null
  action: string
  resource_type: string
  resource_id: string
  old_values?: Record<string, any> | null
  new_values?: Record<string, any> | null
  ip_address?: string | null
  user_agent?: string | null
  created_at: string
  user?: {
    id: string
    full_name: string
    email: string
    role: string
  } | null
}

export interface DepartmentStat {
  department_id: string
  department_name: string
  count: number
  percentage: number
}

export interface CategoryStat {
  category_id: string
  category_name: string
  count: number
  percentage: number
}

export interface MonthlyTrend {
  month: string
  count: number
  resolved: number
}

export interface DuplicateStats {
  total_clusters: number
  total_duplicates: number
  duplicate_percentage: number
}

export interface RoutingStats {
  total_routed: number
  corrected_routings: number
  correction_rate: number
}

export interface DepartmentPerformance {
  department_id: string
  department_name: string
  total_assigned: number
  resolved: number
  overdue: number
  avg_resolution_time_hours: number
  sla_compliance_rate: number
}

export interface SLACompliance {
  category_id: string
  category_name: string
  total_complaints: number
  within_sla: number
  overdue: number
  compliance_rate: number
}

export interface AIInsight {
  id: string
  type: 'trend' | 'anomaly' | 'recommendation' | 'alert'
  title: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  related_department_id?: string | null
  related_category_id?: string | null
  data_points: Record<string, any>
  created_at: string
}

export interface DashboardStats {
  total_complaints: number
  pending_complaints: number
  in_progress_complaints: number
  resolved_complaints: number
  overdue_complaints: number
  avg_resolution_time_hours: number
  department_distribution: DepartmentStat[]
  category_distribution: CategoryStat[]
  monthly_trends: MonthlyTrend[]
  duplicate_stats: DuplicateStats
  routing_stats: RoutingStats
  department_performance: DepartmentPerformance[]
  sla_compliance: SLACompliance[]
  priority_distribution?: Array<{ priority: string; count: number }>
  language_distribution?: Array<{ language: string; count: number }>
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
  unread_count?: number
}

// Request payload interfaces
export interface RegisterRequest {
  email: string
  password: string
  full_name: string
  role?: UserRole
  department_id?: string
  phone?: string
  preferred_language?: string
}

export interface CreateComplaintRequest {
  title: string
  description: string
  original_description?: string
  language?: string
  category_id?: string
  location_address?: string
  latitude?: number
  longitude?: number
  ward?: string
  zone?: string
  image_urls?: string[]
}

export interface UpdateComplaintRequest {
  title?: string
  description?: string
  location_address?: string
  latitude?: number
  longitude?: number
  ward?: string
  zone?: string
  priority?: ComplaintPriority
}

export interface StatusUpdateRequest {
  status: ComplaintStatus
  notes?: string
}

export interface AssignRequest {
  officer_id: string
  notes?: string
}

export interface ReassignRequest {
  officer_id: string
  reason: string
  notes?: string
}

export interface AddNoteRequest {
  notes: string
  action?: string
}

export interface FeedbackRequest {
  rating: number
  comments?: string
}

export interface CreateDepartmentRequest {
  name: string
  code: string
  description?: string
  contact_email: string
  contact_phone?: string
  address?: string
}

export interface UpdateDepartmentRequest extends Partial<CreateDepartmentRequest> {
  is_active?: boolean
  head_officer_id?: string
}

export interface CreateCategoryRequest {
  name: string
  code: string
  description?: string
  department_id: string
  keywords: string[]
  sla_hours: number
}

export interface UpdateCategoryRequest extends Partial<CreateCategoryRequest> {
  is_active?: boolean
}

export interface CreateRoutingRuleRequest {
  category_id: string
  department_id: string
  priority: number
  conditions?: Record<string, any> | null
}

export interface UpdateRoutingRuleRequest extends Partial<CreateRoutingRuleRequest> {
  is_active?: boolean
}

export interface CorrectRoutingRequest {
  correct_department_id: string
  reason: string
}

export interface ComplaintListParams {
  status?: string
  priority?: string
  department_id?: string
  category_id?: string
  assigned_officer_id?: string
  ward?: string
  search?: string
  overdue?: boolean
  routing_corrected?: boolean
  page?: number
  page_size?: number
}

export interface AnalyticsParams {
  department_id?: string
  category_id?: string
  priority?: string
  status?: string
  ward?: string
  date_from?: string
  date_to?: string
}

export interface StatsParams {
  date_from?: string
  date_to?: string
}

export interface CategoryListParams {
  department_id?: string
  active_only?: boolean
}

export interface UserListParams {
  role?: string
  department_id?: string
  search?: string
  page?: number
  page_size?: number
}

export interface NotificationListParams {
  unread_only?: boolean
  page?: number
  page_size?: number
}

export interface CreateUserRequest {
  email: string
  password: string
  full_name: string
  role: UserRole
  department_id?: string
  phone?: string
  preferred_language?: string
}

export interface UpdateUserRequest {
  full_name?: string
  phone?: string
  preferred_language?: string
  is_active?: boolean
}

export interface LocationInput {
  latitude?: number
  longitude?: number
  ward?: string
}
