import * as React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, getRedirectPath } from '@/contexts/AuthContext'
import { MainLayout } from '@/components/layout/main-layout'
import { LoadingScreen } from '@/components/shared/badges'

// Public & Auth
import { LandingPage } from '@/pages/landing'
import { LoginPage } from '@/pages/auth/login'
import { RegisterPage } from '@/pages/auth/register'

// Shared
import { ComplaintDetailPage } from '@/pages/shared/complaint-detail'

// Citizen Portal
import { CitizenDashboard } from '@/pages/citizen/dashboard'
import { CitizenSubmitPage } from '@/pages/citizen/submit'
import { CitizenComplaintsPage } from '@/pages/citizen/complaints'
import { TrackComplaintPage } from '@/pages/citizen/track'
import { CitizenNotificationsPage } from '@/pages/citizen/notifications'

// Officer Portal
import { OfficerDashboard } from '@/pages/officer/dashboard'
import { OfficerComplaintsPage } from '@/pages/officer/complaints'
import { OfficerProfilePage } from '@/pages/officer/profile'

// Department Admin Portal
import { DepartmentAdminDashboard } from '@/pages/dept-admin/dashboard'
import { DepartmentAssignPage } from '@/pages/dept-admin/assign'
import { DepartmentOfficersPage } from '@/pages/dept-admin/officers'

// Super Admin & Shared Admin Pages
import { SuperAdminDashboard } from '@/pages/super-admin/dashboard'
import { AdminComplaintsPage } from '@/pages/super-admin/complaints'
import { SuperAdminDepartmentsPage } from '@/pages/super-admin/departments'
import { SuperAdminUsersPage } from '@/pages/super-admin/users'
import { CategoriesPage } from '@/pages/super-admin/categories'
import { SuperAdminRoutingPage } from '@/pages/super-admin/routing'
import { SuperAdminAuditPage } from '@/pages/super-admin/audit'
import type { UserRole } from '@/types'

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[]
  children: React.ReactNode
}) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingScreen label="Checking session..." /></div>
  if (!user) return <Navigate to="/login" replace />
  if (!allowedRoles.includes(user.role)) return <Navigate to={getRedirectPath(user.role)} replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/auth/register" element={<RegisterPage />} />
      <Route path="/track" element={<TrackComplaintPage publicLayout />} />

      {/* Citizen Portal */}
      <Route
        path="/citizen"
        element={
          <ProtectedRoute allowedRoles={['citizen', 'super_admin']}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/citizen/dashboard" replace />} />
        <Route path="dashboard" element={<CitizenDashboard />} />
        <Route path="submit" element={<CitizenSubmitPage />} />
        <Route path="complaints" element={<CitizenComplaintsPage />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="track" element={<TrackComplaintPage />} />
        <Route path="notifications" element={<CitizenNotificationsPage />} />
      </Route>

      {/* Officer Portal */}
      <Route
        path="/officer"
        element={
          <ProtectedRoute allowedRoles={['officer', 'super_admin']}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/officer/dashboard" replace />} />
        <Route path="dashboard" element={<OfficerDashboard />} />
        <Route path="complaints" element={<OfficerComplaintsPage mode="all" />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="tasks" element={<OfficerComplaintsPage mode="tasks" />} />
        <Route path="overdue" element={<OfficerComplaintsPage mode="overdue" />} />
        <Route path="profile" element={<OfficerProfilePage />} />
      </Route>

      {/* Department Admin Portal */}
      <Route
        path="/admin/department"
        element={
          <ProtectedRoute allowedRoles={['department_admin', 'super_admin']}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/department/dashboard" replace />} />
        <Route path="dashboard" element={<DepartmentAdminDashboard />} />
        <Route path="complaints" element={<AdminComplaintsPage portalPrefix="/admin/department" />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="assign" element={<DepartmentAssignPage />} />
        <Route path="officers" element={<DepartmentOfficersPage />} />
        <Route path="analytics" element={<SuperAdminDashboard scopedToDepartment />} />
        <Route path="categories" element={<CategoriesPage deptScoped />} />
      </Route>

      {/* Super Admin Portal */}
      <Route
        path="/admin/super"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/super/dashboard" replace />} />
        <Route path="dashboard" element={<SuperAdminDashboard />} />
        <Route path="complaints" element={<AdminComplaintsPage portalPrefix="/admin/super" />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="departments" element={<SuperAdminDepartmentsPage />} />
        <Route path="users" element={<SuperAdminUsersPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="routing" element={<SuperAdminRoutingPage />} />
        <Route path="analytics" element={<SuperAdminDashboard />} />
        <Route path="audit" element={<SuperAdminAuditPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
