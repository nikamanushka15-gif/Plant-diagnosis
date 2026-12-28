import { useState, useEffect, useRef, useCallback } from 'react'
import { MapPin, Navigation, RefreshCw, Loader2, ExternalLink, AlertCircle } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const SEARCH_RADIUS_METERS = 15000

const userIcon = L.divIcon({
  className: 'custom-user-pin',
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#c69a65;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

const nurseryIcon = L.divIcon({
  className: 'custom-nursery-pin',
  html: '<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#1e4d36;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:13px;line-height:1;">🌱</span></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -24],
})

function safeHttpUrl(url) {
  if (!url || typeof url !== 'string') return null
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null
  } catch {
    return null
  }
}

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function normalizeElement(el, userLat, userLng) {
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  if (typeof lat !== 'number' || typeof lon !== 'number') return null

  const tags = el.tags || {}
  const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:city']]
    .filter(Boolean)
    .join(', ')

  return {
    id: `${el.type}-${el.id}`,
    lat,
    lon,
    name: tags.name || 'Nursery / Garden Store',
    address,
    phone: tags.phone || tags['contact:phone'] || '',
    hours: tags.opening_hours || '',
    website: safeHttpUrl(tags.website || tags['contact:website']),
    distanceKm: getDistanceKm(userLat, userLng, lat, lon),
  }
}

async function queryOverpass(lat, lng) {
  const query = `
    [out:json][timeout:25];
    (
      node["shop"="garden_centre"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      way["shop"="garden_centre"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      relation["shop"="garden_centre"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      node["shop"="florist"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      way["shop"="florist"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      node["landuse"="plant_nursery"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      way["landuse"="plant_nursery"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
      relation["landuse"="plant_nursery"](around:${SEARCH_RADIUS_METERS},${lat},${lng});
    );
    out center;
  `

  const servers = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.openstreetmap.fr/api/interpreter',
  ]

  for (const server of servers) {
    try {
      const response = await fetch(server, {
        method: 'POST',
        body: query,
      })
      if (!response.ok) continue
      const data = await response.json()
      const elements = Array.isArray(data.elements) ? data.elements : []
      return elements
        .map((el) => normalizeElement(el, lat, lng))
        .filter(Boolean)
        .sort((a, b) => a.distanceKm - b.distanceKm)
    } catch (err) {
      console.error(`${server} failed:`, err)
    }
  }

  throw new Error('Nursery servers are busy right now. Please try again in a moment.')
}

export default function NearbyNursery() {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const routeLayerRef = useRef(null)
  const userLocationRef = useRef(null)

  const [nurseries, setNurseries] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [routeInfo, setRouteInfo] = useState(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  const getDirections = useCallback(async (nursery) => {
    if (!userLocationRef.current || !mapInstanceRef.current) return
    const [startLat, startLng] = userLocationRef.current
    setRouteLoading(true)
    setRouteError('')

    try {
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${nursery.lon},${nursery.lat}?overview=full&geometries=geojson`
      )
      if (!response.ok) throw new Error('Route request failed')
      const data = await response.json()
      const route = data.routes?.[0]
      if (!route?.geometry?.coordinates?.length) {
        throw new Error('No route found')
      }

      const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      if (routeLayerRef.current) {
        mapInstanceRef.current.removeLayer(routeLayerRef.current)
      }
      routeLayerRef.current = L.polyline(coords, {
        color: '#183f32',
        weight: 5,
        opacity: 0.9,
      }).addTo(mapInstanceRef.current)

      mapInstanceRef.current.fitBounds(routeLayerRef.current.getBounds(), {
        padding: [30, 30],
      })

      setRouteInfo({
        name: nursery.name,
        durationMin: Math.max(1, Math.round(route.duration / 60)),
        distanceKm: (route.distance / 1000).toFixed(1),
        startLat,
        startLng,
        destLat: nursery.lat,
        destLng: nursery.lon,
      })
    } catch (err) {
      console.error(err)
      setRouteError(
        'Could not draw the route on the map. Use the OpenStreetMap link below for directions.'
      )
      setRouteInfo({
        name: nursery.name,
        durationMin: null,
        distanceKm: nursery.distanceKm.toFixed(1),
        startLat,
        startLng,
        destLat: nursery.lat,
        destLng: nursery.lon,
      })
    }
    setRouteLoading(false)
  }, [])

  useEffect(() => {
    let active = true

    const buildPopupDom = (n) => {
      const wrap = document.createElement('div')
      wrap.style.minWidth = '180px'

      const title = document.createElement('strong')
      title.textContent = n.name
      wrap.appendChild(title)

      const addLine = (text) => {
        const div = document.createElement('div')
        div.style.fontSize = '12px'
        div.style.color = '#444'
        div.style.marginTop = '2px'
        div.textContent = text
        wrap.appendChild(div)
      }

      if (n.address) addLine(`📍 ${n.address}`)
      if (n.phone) addLine(`📞 ${n.phone}`)
      if (n.hours) addLine(`🕒 ${n.hours}`)
      addLine(`📏 ${n.distanceKm.toFixed(1)} km away`)

      if (n.website) {
        const link = document.createElement('a')
        link.href = n.website
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.textContent = '🌐 Website'
        link.style.display = 'inline-block'
        link.style.fontSize = '12px'
        link.style.color = '#2e7d52'
        link.style.marginTop = '4px'
        wrap.appendChild(link)
      }

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = 'Get Directions'
      btn.style.display = 'block'
      btn.style.width = '100%'
      btn.style.marginTop = '8px'
      btn.style.padding = '7px 10px'
      btn.style.background = '#1e4d36'
      btn.style.color = '#fff'
      btn.style.border = 'none'
      btn.style.borderRadius = '10px'
      btn.style.fontWeight = '600'
      btn.style.cursor = 'pointer'
      btn.onclick = () => getDirections(n)
      wrap.appendChild(btn)

      return wrap
    }

    const renderMap = (lat, lng, results) => {
      if (!mapRef.current || !active) return
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }

      userLocationRef.current = [lat, lng]

      const map = L.map(mapRef.current).setView([lat, lng], 13)
      mapInstanceRef.current = map

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map)

      L.marker([lat, lng], { icon: userIcon })
        .addTo(map)
        .bindPopup('You are here')
        .openPopup()

      results.forEach((n) => {
        L.marker([n.lat, n.lon], { icon: nurseryIcon })
          .addTo(map)
          .bindPopup(buildPopupDom(n))
      })

      setTimeout(() => map.invalidateSize(), 150)
    }

    const start = () => {
      if (!navigator.geolocation) {
        setErrorMsg('Location is not supported by your browser.')
        setLoading(false)
        return
      }

      setLoading(true)
      setErrorMsg('')
      setRouteInfo(null)
      setRouteError('')

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          if (!active) return
          const { latitude, longitude } = position.coords
          let results = []
          try {
            results = await queryOverpass(latitude, longitude)
            if (!active) return
            setNurseries(results)
          } catch (err) {
            if (!active) return
            setErrorMsg(err.message)
          }
          renderMap(latitude, longitude, results)
          setLoading(false)
        },
        () => {
          if (!active) return
          setErrorMsg('Could not get your location. Please allow location access.')
          setLoading(false)
        },
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
      )
    }

    start()

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mapInstanceRef.current) {
        mapInstanceRef.current.closePopup()
      }
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      active = false
      document.removeEventListener('keydown', handleKeyDown)
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
      routeLayerRef.current = null
    }
  }, [retryCount, getDirections])

  const openOsmDirections = (info) => {
    if (typeof info.startLat === 'number' && typeof info.startLng === 'number') {
      return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${info.startLat}%2C${info.startLng}%3B${info.destLat}%2C${info.destLng}`
    }
    return `https://www.openstreetmap.org/?mlat=${info.destLat}&mlon=${info.destLng}#map=15/${info.destLat}/${info.destLng}`
  }

  return (
    <div className="garden-card rounded-[20px] p-5 sm:p-7 w-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
              Nearby Nurseries
            </h2>
            <p className="text-sm text-moss mt-0.5">
              Nurseries and garden stores within 15 km.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRetryCount((c) => c + 1)}
          disabled={loading}
          className="shrink-0 min-h-[38px] inline-flex items-center gap-1.5 text-xs font-semibold bg-sage text-forest border border-sage-strong px-3 py-1.5 rounded-full hover:bg-sage-strong/70 disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Small Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-moss mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-gold border-2 border-white shadow-sm" />
          You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-forest border-2 border-white shadow-sm" />
          Nursery / Garden Store
        </span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm font-medium text-forest mb-3">
          <Loader2 className="w-4 h-4 animate-spin text-leaf" />
          <span>Finding your location and nearby nurseries...</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-3 flex items-start gap-2.5 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-2xl p-3.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      <div className="relative isolate z-0 rounded-2xl overflow-hidden border border-border-soft shadow-inner">
        <div ref={mapRef} className="w-full h-64 sm:h-80 bg-sage/50" />
      </div>

      {routeLoading && (
        <p className="mt-3 text-sm font-medium text-forest flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Finding route...
        </p>
      )}

      {routeError && (
        <p className="mt-3 text-xs text-[#7d5526] bg-gold-soft border border-gold/30 rounded-[14px] p-3">
          {routeError}
        </p>
      )}

      {routeInfo && (
        <div className="mt-3 p-4 bg-sage/65 border border-sage-strong rounded-2xl text-sm text-forest flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-bold">{routeInfo.name}</p>
            <p className="text-xs text-forest/80 mt-0.5">
              {routeInfo.distanceKm} km
              {routeInfo.durationMin ? ` • approx ${routeInfo.durationMin} min` : ''}
            </p>
          </div>
          <a
            href={openOsmDirections(routeInfo)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 bg-white border border-sage-strong text-forest text-xs font-semibold px-4 py-2 rounded-full hover:bg-linen shrink-0 transition"
          >
            Open in OpenStreetMap
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {!loading && nurseries.length === 0 && !errorMsg && (
        <p className="text-moss text-sm mt-4 text-center py-6 bg-linen/70 rounded-2xl border border-dashed border-border-soft">
          No nurseries found within 15 km.
        </p>
      )}

      {nurseries.length > 0 && (
        <div className="mt-5">
          <h3 className="font-display text-lg font-normal text-forest mb-2.5">
            Nurseries Found ({nurseries.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-0.5">
            {nurseries.slice(0, 15).map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between gap-3 p-3.5 bg-linen/60 border border-border-soft rounded-2xl hover:border-sage-strong hover:bg-white transition"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-bark truncate">{n.name}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-semibold bg-sage text-forest px-2 py-0.5 rounded-full">
                      {n.distanceKm.toFixed(1)} km
                    </span>
                    {n.address && (
                      <span className="text-xs text-moss truncate max-w-[180px]">
                        {n.address}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => getDirections(n)}
                  className="shrink-0 min-h-[38px] inline-flex items-center justify-center gap-1.5 bg-forest text-white text-xs font-semibold px-3.5 py-2 rounded-full hover:bg-forest-dark transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Go
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
