import * as React from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Landmark, Mail, Lock, Eye, EyeOff, AlertCircle, User, Shield, Building2, Crown, ArrowLeft } from 'lucide-react'
import { useAuth, getRedirectPath } from '@/contexts/AuthContext'
import { toast } from 'sonner'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginForm = z.infer<typeof loginSchema>

const DEMO_ACCOUNTS = [
  { label: 'Citizen (Telugu)', email: 'citizen@janmitra.demo', icon: User, cls: 'border-blue-200 bg-blue-50/70 text-blue-800 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-800' },
  { label: 'Roads Officer', email: 'officer.roads@janmitra.demo', icon: Shield, cls: 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800' },
  { label: 'Water Dept Admin', email: 'admin.water@janmitra.demo', icon: Building2, cls: 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800' },
  { label: 'Super Admin', email: 'superadmin@janmitra.demo', icon: Crown, cls: 'border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-800' },
]

export function LoginPage() {
  const navigate = useNavigate()
  const { login, user, loading: authLoading } = useAuth()
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (user) {
      navigate(getRedirectPath(user.role), { replace: true })
    }
  }, [user, navigate])

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const performLogin = async (email: string, password: string) => {
    setError('')
    try {
      await login(email, password)
      toast.success('Signed in successfully')
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Invalid email or password'
      setError(message)
      toast.error(message)
    }
  }

  const onSubmit = async (data: LoginForm) => {
    await performLogin(data.email, data.password)
  }

  const handleDemoFill = async (email: string) => {
    setValue('email', email)
    setValue('password', 'Demo@123')
    await performLogin(email, 'Demo@123')
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-transparent px-4 py-10">
      <div className="w-full max-w-md mb-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Portal Home
        </Link>
      </div>
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary shadow-sm">
            <Landmark className="h-7 w-7 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl font-bold">Sign in to JanMitra AI</CardTitle>
          <CardDescription>
            AI-Assisted Citizen Grievance Classification & Routing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@janmitra.demo"
                  className="pl-10"
                  {...register('email')}
                  disabled={authLoading}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-10 pr-10"
                  {...register('password')}
                  disabled={authLoading}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={authLoading}>
              Sign In
            </Button>
          </form>

          <Separator className="my-5" />

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-muted-foreground text-center">
              Quick Hackathon Demo Access (Password: <code className="font-mono text-foreground">Demo@123</code>)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleDemoFill(acc.email)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors text-left ${acc.cls}`}
                >
                  <acc.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{acc.label}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            New citizen?{' '}
            <Link to="/register" className="text-primary font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
