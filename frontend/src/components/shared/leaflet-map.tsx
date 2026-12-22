import * as React from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Crosshair } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Fix default Leaflet marker icon paths in Vite bundler
const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})
L.Marker.prototype.options.icon = defaultIcon

const DEFAULT_CENTER: [number, number] = [17.4239, 78.4483] // Hyderabad civic demo center

interface LocationPickerProps {
  latitude?: number | null
  longitude?: number | null
  onChange: (lat: number, lng: number) => void
  height?: string
}

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)))
    },
  })
  return null
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap()
  React.useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true })
  }, [center[0], center[1], map])
  return null
}

export function LeafletLocationPicker({
  latitude,
  longitude,
  onChange,
  height = '280px',
}: LocationPickerProps) {
  const center: [number, number] =
    latitude != null && longitude != null ? [latitude, longitude] : DEFAULT_CENTER

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)))
      },
      () => {
        onChange(DEFAULT_CENTER[0], DEFAULT_CENTER[1])
      }
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          Click anywhere on the map to pin the grievance location
        </span>
        <Button type="button" variant="outline" size="sm" onClick={handleUseMyLocation} className="h-7 text-xs">
          <Crosshair className="mr-1 h-3 w-3" />
          Use GPS
        </Button>
      </div>
      <div className="rounded-lg overflow-hidden border" style={{ height }}>
        <MapContainer center={center} zoom={12} scrollWheelZoom={true} className="h-full w-full z-0">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onChange={onChange} />
          <Recenter center={center} />
          {latitude != null && longitude != null && (
            <Marker position={[latitude, longitude]}>
              <Popup>
                Selected Location<br />
                {latitude.toFixed(5)}, {longitude.toFixed(5)}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
      {latitude != null && longitude != null && (
        <p className="text-xs text-muted-foreground font-mono">
          Pinned Coordinates: {latitude.toFixed(6)}, {longitude.toFixed(6)}
        </p>
      )}
    </div>
  )
}

export interface MapMarkerItem {
  id: string
  lat: number
  lng: number
  title: string
  subtitle?: string
}

export function LeafletMapViewer({
  markers,
  height = '260px',
}: {
  markers: MapMarkerItem[]
  height?: string
}) {
  const valid = markers.filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng))
  const center: [number, number] = valid.length > 0 ? [valid[0].lat, valid[0].lng] : DEFAULT_CENTER

  return (
    <div className="rounded-lg overflow-hidden border" style={{ height }}>
      <MapContainer center={center} zoom={valid.length === 1 ? 14 : 11} scrollWheelZoom={false} className="h-full w-full z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {valid.map((m) => (
          <Marker key={m.id} position={[m.lat, m.lng]}>
            <Popup>
              <div className="text-xs">
                <p className="font-semibold">{m.title}</p>
                {m.subtitle && <p className="text-slate-600 mt-0.5">{m.subtitle}</p>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
