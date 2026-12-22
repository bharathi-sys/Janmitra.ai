import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, Upload, Languages, Copy, AlertTriangle, CheckCircle2, X, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { aiApi, complaintsApi, uploadApi } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { LeafletLocationPicker } from '@/components/shared/leaflet-map'
import { PriorityBadge } from '@/components/shared/badges'
import type { AIAnalyzeResult, Complaint } from '@/types'

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'hi', label: 'Hindi (हिंदी)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml', label: 'Malayalam (മലയാളം)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
]

const QUICK_SAMPLES = [
  {
    label: 'Telugu: Damaged Road',
    language: 'te',
    title: 'మా కాలనీలో రోడ్డు చాలా దెబ్బతిన్నది',
    description: 'మా కాలనీలో రోడ్డు చాలా దెబ్బతిన్నది మరియు పెద్ద గుంతలు ఉన్నాయి. ప్రమాదాలు జరుగుతున్నాయి.',
    ward: 'Ward 12',
    address: 'Kukatpally Main Road, Ward 12',
    lat: 17.4849,
    lng: 78.4138,
  },
  {
    label: 'Hindi: Water Shortage',
    language: 'hi',
    title: 'वार्ड 5 में तीन दिनों से पानी की सप्लाई नहीं है',
    description: 'हमारे क्षेत्र वार्ड 5 में तीन दिनों से पानी की सप्लाई नहीं है। कृपया तुरंत पीने का पानी भेजें।',
    ward: 'Ward 5',
    address: 'Banjara Lane, Ward 5',
    lat: 17.4242,
    lng: 78.4485,
  },
  {
    label: 'Tamil: Dark Streetlight',
    language: 'ta',
    title: 'வார்டு 9 தெருவிளக்கு எரியவில்லை',
    description: 'எங்கள் பகுதியில் வார்டு 9 தெருவிளக்கு மூன்று நாட்களாக எரியவில்லை, மிகவும் இருட்டாக உள்ளது.',
    ward: 'Ward 9',
    address: 'Temple Street, Ward 9',
    lat: 17.4368,
    lng: 78.4012,
  },
]

function deriveTitle(text: string): string {
  const clean = text.trim()
  const firstLine = clean.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim() || clean
  const base = firstLine.length >= 4 ? firstLine : clean
  if (base.length <= 120) return base
  const sliced = base.slice(0, 120)
  const lastSpace = sliced.lastIndexOf(' ')
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()
}

export function CitizenSubmitPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [complaintText, setComplaintText] = React.useState('')
  const [language, setLanguage] = React.useState(user?.preferred_language || 'en')
  const [locationAddress, setLocationAddress] = React.useState('')
  const [resolvingAddress, setResolvingAddress] = React.useState(false)
  const [ward, setWard] = React.useState('')
  const [latitude, setLatitude] = React.useState<number | null>(17.4239)
  const [longitude, setLongitude] = React.useState<number | null>(78.4483)
  const geocodeAbortRef = React.useRef<AbortController | null>(null)

  React.useEffect(() => {
    return () => {
      geocodeAbortRef.current?.abort()
    }
  }, [])

  const handleLocationChange = async (lat: number, lng: number) => {
    setLatitude(lat)
    setLongitude(lng)

    geocodeAbortRef.current?.abort()
    const controller = new AbortController()
    geocodeAbortRef.current = controller
    setResolvingAddress(true)

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        }
      )
      if (!res.ok) throw new Error('Geocoding request failed')
      const data = await res.json()
      const resolved = typeof data?.display_name === 'string' ? data.display_name.trim() : ''
      if (resolved && geocodeAbortRef.current === controller) {
        setLocationAddress(resolved)
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        toast.error('Could not fetch address for the pinned location. You can enter it manually.')
      }
    } finally {
      if (geocodeAbortRef.current === controller) {
        setResolvingAddress(false)
      }
    }
  }
  const [imageUrls, setImageUrls] = React.useState<string[]>([])
  const [uploading, setUploading] = React.useState(false)

  const [preview, setPreview] = React.useState<AIAnalyzeResult | null>(null)
  const [analyzing, setAnalyzing] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [submitted, setSubmitted] = React.useState<Complaint | null>(null)

  const handleSample = (s: (typeof QUICK_SAMPLES)[number]) => {
    setLanguage(s.language)
    setComplaintText(`${s.title}\n${s.description}`)
    setWard(s.ward)
    setLocationAddress(s.address)
    setLatitude(s.lat)
    setLongitude(s.lng)
    setPreview(null)
    toast.info(`Loaded ${s.label} sample — click "Preview AI Analysis" or Submit!`)
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadApi.uploadImage(file)
      setImageUrls((prev) => [...prev, res.data.url])
      toast.success('Photo uploaded')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Image upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handlePreviewAI = async () => {
    const cleanText = complaintText.trim()
    if (cleanText.length < 6) {
      toast.error('Enter your complaint (at least 6 characters) to analyze.')
      return
    }
    setAnalyzing(true)
    try {
      const res = await aiApi.analyze({
        title: deriveTitle(cleanText),
        description: cleanText,
        preferred_language: language,
        latitude: latitude ?? undefined,
        longitude: longitude ?? undefined,
        ward: ward || undefined,
      })
      setPreview(res.data)
      toast.success('AI analysis complete!')
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'AI preview failed')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanText = complaintText.trim()
    if (cleanText.length < 8) {
      toast.error('Please describe your complaint (at least 8 characters).')
      return
    }
    setSubmitting(true)
    try {
      const res = await complaintsApi.create({
        title: deriveTitle(cleanText),
        description: cleanText,
        original_description: cleanText,
        language,
        location_address: locationAddress || undefined,
        ward: ward || undefined,
        latitude: latitude ?? undefined,
        longitude: longitude ?? undefined,
        image_urls: imageUrls,
      })
      setSubmitted(res.data)
      toast.success(`Complaint ${res.data.tracking_id} submitted & routed!`)
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to submit complaint')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    const ai = submitted.ai_classification
    return (
      <Card className="max-w-2xl mx-auto shadow-sm border-emerald-200 dark:border-emerald-900">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <CardTitle className="text-2xl">Complaint Submitted Successfully</CardTitle>
          <CardDescription>Save your unique tracking ID to follow status updates.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-xl bg-muted/60 p-4 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Tracking ID</p>
            <p className="font-mono text-2xl font-bold text-primary mt-1">{submitted.tracking_id}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Detected Language</p>
              <p className="font-semibold">{ai?.language_name || submitted.language.toUpperCase()}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Assigned Department</p>
              <p className="font-semibold">{submitted.department?.name || ai?.department}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="font-semibold">{submitted.category?.name || ai?.category}</p>
            </div>
            <div className="rounded-lg border p-3 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Priority</p>
                <p className="text-xs text-muted-foreground mt-0.5">{ai?.urgency}</p>
              </div>
              <PriorityBadge priority={submitted.priority} />
            </div>
          </div>
          {submitted.language !== 'en' && submitted.translated_description && (
            <div className="rounded-lg border bg-indigo-50/50 dark:bg-indigo-950/30 p-3 text-sm">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">Translated Processing Text</p>
              <p>{submitted.translated_description}</p>
            </div>
          )}
          {submitted.duplicate_matches && submitted.duplicate_matches.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 text-sm">
              <p className="font-semibold flex items-center gap-1.5 text-amber-900 dark:text-amber-100">
                <Copy className="h-4 w-4" /> {submitted.duplicate_matches.length} similar complaint(s) linked for review
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-200 mt-1">
                Your complaint was preserved as its own record and suggested for cluster review (top match: {submitted.duplicate_matches[0].tracking_id}, {Math.round(submitted.duplicate_matches[0].similarity_score * 100)}% similar).
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-3 justify-center pt-2">
            <Button onClick={() => navigate(`/citizen/complaints/${submitted.id}`)}>View Complaint Details</Button>
            <Button variant="outline" onClick={() => { setSubmitted(null); setComplaintText(''); setPreview(null); setImageUrls([]) }}>
              Submit Another
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Submit New Civic Grievance</CardTitle>
            <CardDescription>
              Describe your issue in any supported language. Our AI pipeline detects language, classifies, finds duplicates, and routes it automatically.
            </CardDescription>
            <div className="flex flex-wrap gap-2 pt-2">
              {QUICK_SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleSample(s)}
                  className="text-xs rounded-full border bg-muted/60 px-3 py-1 hover:border-primary hover:text-primary transition-colors"
                >
                  Try: {s.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="lang">Preferred Language</Label>
                  <select
                    id="lang"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ward">Ward / Locality</Label>
                  <Input id="ward" placeholder="e.g. Ward 12" value={ward} onChange={(e) => setWard(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="complaint">Complaint (Title & Description — original text preserved)</Label>
                <Textarea
                  id="complaint"
                  rows={5}
                  placeholder="First line serves as the summary title. Describe the issue, how long it has been occurring, and who is affected..."
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  The first line is automatically used as the complaint title.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="addr">Landmark / Address</Label>
                  {resolvingAddress && (
                    <span className="text-[11px] text-muted-foreground">Looking up address...</span>
                  )}
                </div>
                <Input
                  id="addr"
                  placeholder="Click on the map to auto-fill, or type street name / landmark"
                  value={locationAddress}
                  onChange={(e) => setLocationAddress(e.target.value)}
                />
              </div>

              <LeafletLocationPicker
                latitude={latitude}
                longitude={longitude}
                onChange={handleLocationChange}
              />

              <div className="space-y-2">
                <Label>Supporting Photos (Optional, JPG/PNG/WebP up to 10MB)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer rounded-md border border-dashed px-4 py-2 text-xs font-medium hover:border-primary hover:text-primary">
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading...' : 'Attach Image'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} disabled={uploading} />
                  </label>
                  {imageUrls.map((url, idx) => (
                    <div key={url} className="relative h-14 w-14 rounded overflow-hidden border">
                      <img src={url} alt="Attachment" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImageUrls((p) => p.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="button" variant="outline" onClick={handlePreviewAI} loading={analyzing}>
                  <Sparkles className="mr-1.5 h-4 w-4" /> Preview AI Analysis
                </Button>
                <Button type="submit" loading={submitting} className="flex-1 sm:flex-initial">
                  <Send className="mr-1.5 h-4 w-4" /> Submit Complaint
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Live AI Pipeline Preview Column */}
      <div className="lg:col-span-5">
        <Card className="sticky top-20 border-indigo-200 dark:border-indigo-900">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" /> Live AI Pipeline Preview
            </CardTitle>
            <CardDescription>
              Inspect how JanMitra AI interprets language, priority, department routing, and semantic duplicates before submitting.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!preview ? (
              <div className="rounded-lg border border-dashed py-10 px-4 text-center text-xs text-muted-foreground space-y-2">
                <Sparkles className="h-6 w-6 mx-auto text-muted-foreground/60" />
                <p>Click <strong>"Preview AI Analysis"</strong> or try one of the Telugu / Hindi / Tamil samples on the left.</p>
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Languages className="h-3.5 w-3.5" /> Detected: <strong className="text-foreground">{preview.language_name}</strong> ({Math.round((preview.language_confidence || 0) * 100)}%)
                  </span>
                  {preview.fallback_mode && (
                    <span className="text-[10px] rounded-full border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-amber-800 dark:text-amber-200">
                      Local NLP Mode
                    </span>
                  )}
                </div>

                {preview.detected_language !== 'en' && (
                  <div className="rounded-lg bg-muted/60 p-3 text-xs">
                    <p className="font-semibold text-primary mb-1">English Normalization</p>
                    <p>{preview.translated_text}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border p-2.5">
                    <p className="text-muted-foreground">Category</p>
                    <p className="font-semibold mt-0.5">{preview.category}</p>
                  </div>
                  <div className="rounded-lg border p-2.5">
                    <p className="text-muted-foreground">Routed Department</p>
                    <p className="font-semibold mt-0.5">{preview.department}</p>
                  </div>
                  <div className="rounded-lg border p-2.5">
                    <p className="text-muted-foreground">Confidence</p>
                    <p className="font-semibold mt-0.5">{Math.round((preview.confidence || 0) * 100)}%</p>
                  </div>
                  <div className="rounded-lg border p-2.5 flex items-center justify-between">
                    <span className="text-muted-foreground">Priority</span>
                    <PriorityBadge priority={preview.priority} />
                  </div>
                </div>

                {preview.priority_explanation && (
                  <div className="rounded-lg border p-3 text-xs leading-relaxed">
                    <p className="font-semibold mb-0.5">Priority Explanation ({preview.urgency})</p>
                    <p className="text-muted-foreground">{preview.priority_explanation}</p>
                  </div>
                )}

                {preview.requires_human_review && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 p-2.5 text-xs text-red-800 dark:text-red-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    Flagged as critical — official human review required before closing.
                  </div>
                )}

                {preview.keywords && preview.keywords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {preview.keywords.map((k) => (
                      <span key={k} className="rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-[11px]">
                        {k}
                      </span>
                    ))}
                  </div>
                )}

                <div className="border-t pt-3 space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Copy className="h-3.5 w-3.5 text-primary" />
                    Semantic Duplicate Check ({preview.duplicates.length} match{preview.duplicates.length === 1 ? '' : 'es'})
                  </p>
                  {preview.duplicates.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No closely matching active complaints found nearby.</p>
                  ) : (
                    preview.duplicates.slice(0, 3).map((d) => (
                      <div key={d.complaint_id} className="rounded-lg bg-muted/50 p-2.5 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-primary">{d.tracking_id}</span>
                          <span className="font-semibold text-blue-700 dark:text-blue-300">{Math.round(d.similarity_score * 100)}% similar</span>
                        </div>
                        <p className="truncate font-medium">{d.title}</p>
                        <p className="text-muted-foreground">{d.ward || 'Same area'}{d.distance_km != null ? ` • ${d.distance_km} km` : ''}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
