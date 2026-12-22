import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { authApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'

export function OfficerProfilePage() {
  const { user, refreshUser } = useAuth()
  const [fullName, setFullName] = React.useState(user?.full_name || '')
  const [phone, setPhone] = React.useState(user?.phone || '')
  const [lang, setLang] = React.useState(user?.preferred_language || 'en')
  const [saving, setSaving] = React.useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await authApi.updateProfile({ full_name: fullName, phone, preferred_language: lang })
      await refreshUser()
      toast.success('Profile updated')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Profile & Preferences</CardTitle>
        <CardDescription>Role: <strong className="capitalize">{user?.role.replace(/_/g, ' ')}</strong> • {user?.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fn">Full Name</Label>
            <Input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ph">Phone</Label>
            <Input id="ph" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lg">Preferred Language</Label>
            <select id="lg" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="en">English</option>
              <option value="te">Telugu</option>
              <option value="hi">Hindi</option>
              <option value="ta">Tamil</option>
              <option value="kn">Kannada</option>
              <option value="ml">Malayalam</option>
            </select>
          </div>
          <Button type="submit" loading={saving}>Save Changes</Button>
        </form>
      </CardContent>
    </Card>
  )
}
