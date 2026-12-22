import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Landmark,
  Languages,
  Sparkles,
  Copy,
  GitBranch,
  BarChart3,
  ShieldCheck,
  Search,
  ArrowRight,
  MapPin,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth, getRedirectPath } from '@/contexts/AuthContext'

const FEATURES = [
  { icon: Languages, title: 'Multilingual Intake', desc: 'Submit grievances in Telugu, Hindi, Tamil, Kannada, Malayalam, or English with original text preserved.' },
  { icon: Sparkles, title: 'AI Classification & Priority', desc: 'Automatic category, department, keyword, and explainable priority scoring with human review for critical issues.' },
  { icon: Copy, title: 'Semantic Duplicate Clustering', desc: '384-d embeddings + Haversine geo-proximity link similar issues while preserving every citizen record.' },
  { icon: GitBranch, title: 'Configurable Routing Engine', desc: 'Rule-based department routing with auditable admin correction workflows that record original predictions.' },
  { icon: MapPin, title: 'Interactive Geo-Pinning', desc: 'Leaflet & OpenStreetMap picker lets citizens pinpoint exact potholes, leaks, and outage locations.' },
  { icon: BarChart3, title: 'Real-Time Analytics & Insights', desc: 'Department SLA compliance, monthly trends, duplicate metrics, and DB-derived AI insights via Recharts.' },
]

export function LandingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [trackingId, setTrackingId] = React.useState('')

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault()
    if (!trackingId.trim()) return
    navigate(`/track?id=${encodeURIComponent(trackingId.trim().toUpperCase())}`)
  }

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/60 dark:border-white/10 bg-white/50 dark:bg-slate-900/45 backdrop-blur-xl shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center shadow-sm">
              <Landmark className="h-5 w-5 text-primary-foreground" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-base tracking-tight block">JanMitra AI</span>
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Smart Civic Grievance Portal</span>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild className="hidden sm:inline-flex">
              <Link to="/track">Track Complaint</Link>
            </Button>
            {user ? (
              <Button asChild>
                <Link to={getRedirectPath(user.role)}>Go to Portal <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild>
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link to="/register">Register</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-white/50 dark:border-white/10 bg-white/25 dark:bg-slate-950/20 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-22 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
                <ShieldCheck className="h-3.5 w-3.5" /> Demonstration Platform — Fictional Civic Records
              </span>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
                AI-Assisted Citizen Grievance Classification & Routing
              </h1>
              <p className="text-lg text-muted-foreground max-w-2xl">
                Report civic issues in your language. JanMitra AI detects language, normalizes text, classifies priority, clusters semantic duplicates, routes to the right municipal department, and tracks resolution end-to-end.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" asChild>
                  <Link to="/login">
                    Launch Demo Portals <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/register">Submit as Citizen</Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="shadow-md border-primary/15">
                <CardContent className="p-6 space-y-5">
                  <div>
                    <h2 className="text-lg font-semibold flex items-center gap-2">
                      <Search className="h-4 w-4 text-primary" /> Public Complaint Tracker
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1">
                      Enter your unique tracking ID to check real-time status and workflow history (try <code className="font-mono text-foreground">JM-2026-R12001</code>).
                    </p>
                  </div>
                  <form onSubmit={handleTrack} className="flex gap-2">
                    <Input
                      value={trackingId}
                      onChange={(e) => setTrackingId(e.target.value)}
                      placeholder="e.g. JM-2026-R12001"
                      className="font-mono uppercase"
                    />
                    <Button type="submit">Track</Button>
                  </form>
                  <div className="rounded-lg bg-muted/60 p-4 space-y-2 text-xs">
                    <p className="font-semibold text-foreground">Quick Demo Tracking IDs</p>
                    <div className="flex flex-wrap gap-2">
                      {['JM-2026-R12001', 'JM-2026-W50001', 'JM-2026-RC001', 'JM-2026-RS001'].map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => navigate(`/track?id=${id}`)}
                          className="font-mono rounded border bg-background px-2 py-1 hover:border-primary hover:text-primary transition-colors"
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl font-bold tracking-tight">End-to-End Civic Intelligence Pipeline</h2>
            <p className="text-muted-foreground mt-1">
              Built for citizens, field officers, department administrators, and municipal leadership.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => (
              <Card key={f.title} className="border shadow-sm">
                <CardContent className="p-5 space-y-2.5">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/50 dark:border-white/10 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl py-6 px-4 sm:px-6 text-center text-xs text-muted-foreground">
        JanMitra AI — Hackathon Demonstration Platform. All records, names, and departments shown are fictional demo data.
      </footer>
    </div>
  )
}
