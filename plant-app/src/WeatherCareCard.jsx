import { useState, useEffect, useCallback } from 'react'
import {
  CloudRain,
  Sun,
  ThermometerSun,
  Droplets,
  Wind,
  MapPin,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import {
  readCachedWeather,
  fetchOpenMeteoWeather,
  fetchWeatherForCity,
  getWeatherCareTip,
} from './weatherUtils'

const TONE_STYLES = {
  rain: {
    card: 'bg-white border-sage-strong',
    iconWrap: 'bg-sage text-forest',
    title: 'text-forest',
    Icon: CloudRain,
  },
  heat: {
    card: 'bg-white border-gold/40',
    iconWrap: 'bg-gold-soft text-[#8a602d]',
    title: 'text-[#6e4a1f]',
    Icon: ThermometerSun,
  },
  humid: {
    card: 'bg-white border-sage-strong',
    iconWrap: 'bg-sage text-leaf',
    title: 'text-forest',
    Icon: Droplets,
  },
  cool: {
    card: 'bg-white border-border-soft',
    iconWrap: 'bg-linen text-bark',
    title: 'text-forest',
    Icon: Wind,
  },
  good: {
    card: 'bg-white border-gold/35',
    iconWrap: 'bg-gold-soft text-gold',
    title: 'text-forest',
    Icon: Sun,
  },
  neutral: {
    card: 'bg-white border-border-soft',
    iconWrap: 'bg-sage text-forest',
    title: 'text-forest',
    Icon: Sun,
  },
}

export default function WeatherCareCard({ profileCity = '' }) {
  const cityKey = String(profileCity || '').trim().toLowerCase()
  const [weather, setWeather] = useState(() => readCachedWeather(cityKey))
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const fallbackToProfileCity = useCallback(async () => {
    if (!cityKey) {
      setErrorMsg('Allow location access or add your city in Profile for weather tips.')
      setLoading(false)
      return
    }
    try {
      const cityWeather = await fetchWeatherForCity(profileCity)
      setWeather(cityWeather)
      setErrorMsg('')
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Could not load weather tip for your saved city.')
    }
    setLoading(false)
  }, [cityKey, profileCity])

  const loadWeather = useCallback(() => {
    if (!navigator.geolocation) {
      setLoading(true)
      setErrorMsg('')
      fallbackToProfileCity()
      return
    }
    setLoading(true)
    setErrorMsg('')

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await fetchOpenMeteoWeather(
            pos.coords.latitude,
            pos.coords.longitude,
            { source: 'gps' }
          )
          setWeather(data)
        } catch (err) {
          console.error(err)
          await fallbackToProfileCity()
          return
        }
        setLoading(false)
      },
      () => {
        // Location denied or unavailable — automatically fall back to Profile city!
        fallbackToProfileCity()
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    )
  }, [fallbackToProfileCity])

  // Auto-load silently if location is already granted OR denied with a saved profile city
  useEffect(() => {
    if (weather && (weather.source === 'gps' || weather.cityKey === cityKey)) {
      return
    }

    let active = true
    const init = async () => {
      if (navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({ name: 'geolocation' })
          if (!active) return
          if (status.state === 'granted') {
            loadWeather()
            return
          }
          if (status.state === 'denied' && cityKey) {
            setLoading(true)
            await fallbackToProfileCity()
            return
          }
        } catch {
          // Permissions API unsupported
        }
      }
      if (active && cityKey && !weather) {
        // Provide instant weather tip from profile city without intrusive GPS popup
        setLoading(true)
        await fallbackToProfileCity()
      }
    }

    init()
    return () => {
      active = false
    }
  }, [weather, cityKey, loadWeather, fallbackToProfileCity])

  const tipInfo = getWeatherCareTip(weather)
  const style = TONE_STYLES[tipInfo.tone] || TONE_STYLES.neutral
  const TipIcon = style.Icon

  return (
    <section
      className={`rounded-[20px] border p-5 h-full flex flex-col justify-between shadow-[0_2px_12px_rgba(24,63,50,0.05)] ${style.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${style.iconWrap}`}
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-leaf" />
            ) : (
              <TipIcon className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-moss">
              Weather Care Tip
            </p>
            <h3 className={`font-display text-lg font-normal leading-snug ${style.title}`}>
              {tipInfo.title}
            </h3>
            <p className="text-xs sm:text-sm text-bark/80 mt-0.5 leading-relaxed">
              {tipInfo.tip}
            </p>
          </div>
        </div>

        {weather && (
          <button
            type="button"
            onClick={loadWeather}
            disabled={loading}
            aria-label="Refresh weather tip"
            className="shrink-0 w-9 h-9 rounded-full bg-white/85 border border-border-soft text-forest flex items-center justify-center hover:bg-white transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {weather && (
        <div className="flex flex-wrap gap-2 mt-3.5 pt-3.5 border-t border-border-soft text-xs font-medium text-bark/85">
          <span className="bg-linen px-2.5 py-1 rounded-full">
            {weather.temp}°C now
          </span>
          <span className="bg-linen px-2.5 py-1 rounded-full">
            Rain: {weather.rainChance}%
          </span>
          <span className="bg-linen px-2.5 py-1 rounded-full">
            Humidity: {weather.humidity}%
          </span>
          {weather.source === 'city' && weather.locationLabel && (
            <span className="inline-flex items-center gap-1 bg-sage px-2.5 py-1 rounded-full text-forest">
              <MapPin className="w-3 h-3" />
              {weather.locationLabel}
            </span>
          )}
        </div>
      )}

      {!weather && !loading && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadWeather}
            className="min-h-[40px] inline-flex items-center gap-1.5 bg-forest text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-forest-dark transition shadow-sm"
          >
            <MapPin className="w-3.5 h-3.5" />
            Use my location
          </button>
          {errorMsg && <span className="text-xs text-moss">{errorMsg}</span>}
        </div>
      )}
    </section>
  )
}
