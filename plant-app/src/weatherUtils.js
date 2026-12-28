const CACHE_KEY = 'garden_open_meteo_cache_v2'
const CACHE_TTL_MS = 30 * 60 * 1000 // 30 minutes

const RAIN_CODES = new Set([
  51, 53, 55, 56, 57, // drizzle
  61, 63, 65, 66, 67, // rain
  80, 81, 82, // rain showers
  95, 96, 99, // thunderstorm
])

export function readCachedWeather(expectedCityKey = '') {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      return null
    }
    const cached = parsed.data || null
    // If cached weather came from a profile city, invalidate when city changes
    if (cached?.source === 'city' && expectedCityKey && cached.cityKey !== expectedCityKey) {
      return null
    }
    return cached
  } catch {
    return null
  }
}

export function writeCachedWeather(data) {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data })
    )
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchOpenMeteoWeather(lat, lng, meta = {}) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lng)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code` +
    `&daily=precipitation_probability_max,temperature_2m_max` +
    `&forecast_days=1&timezone=auto`

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Weather service returned status ${res.status}`)
  }
  const json = await res.json()

  const summary = {
    temp: Math.round(json?.current?.temperature_2m ?? 0),
    humidity: Math.round(json?.current?.relative_humidity_2m ?? 0),
    precipitation: Number(json?.current?.precipitation ?? 0),
    weatherCode: Number(json?.current?.weather_code ?? 0),
    rainChance: Math.round(json?.daily?.precipitation_probability_max?.[0] ?? 0),
    maxTemp: Math.round(
      json?.daily?.temperature_2m_max?.[0] ?? json?.current?.temperature_2m ?? 0
    ),
    source: meta.source || 'gps',
    locationLabel: meta.locationLabel || '',
    cityKey: meta.cityKey || '',
  }
  writeCachedWeather(summary)
  return summary
}

/**
 * Free Open-Meteo geocoding lookup (no API key) used when GPS location is denied
 * and the user has saved a city in their Profile.
 */
export async function fetchWeatherForCity(cityName) {
  const trimmed = String(cityName || '').trim()
  if (!trimmed) {
    throw new Error('No city saved in your profile.')
  }

  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}` +
    `&count=1&language=en&format=json`
  const geoRes = await fetch(geoUrl)
  if (!geoRes.ok) {
    throw new Error('Could not find city coordinates.')
  }
  const geoData = await geoRes.json()
  const match = geoData?.results?.[0]
  if (!match || typeof match.latitude !== 'number' || typeof match.longitude !== 'number') {
    throw new Error(`Could not find weather for "${trimmed}".`)
  }

  return await fetchOpenMeteoWeather(match.latitude, match.longitude, {
    source: 'city',
    locationLabel: match.name || trimmed,
    cityKey: trimmed.toLowerCase(),
  })
}

/**
 * Pure helper that turns an Open-Meteo weather summary into a clear gardening tip.
 */
export function getWeatherCareTip(weather) {
  if (!weather) {
    return {
      tone: 'neutral',
      title: 'Check your local weather',
      tip: 'Use your location (or set your city in Profile) to get daily watering advice.',
    }
  }

  const { temp, humidity, precipitation, weatherCode, rainChance, maxTemp } = weather
  const rainingNow = precipitation > 0.5 || RAIN_CODES.has(weatherCode)

  if (rainingNow || rainChance >= 60) {
    return {
      tone: 'rain',
      title: 'Skip watering outdoor plants today',
      tip: rainingNow
        ? 'Rain is active nearby. Move delicate pots out of heavy rain and check pot drainage holes.'
        : `${rainChance}% chance of rain today. Hold off on balcony or terrace watering and let nature help.`,
    }
  }

  if (rainChance >= 35) {
    return {
      tone: 'rain',
      title: 'Light rain possible — check soil first',
      tip: `${rainChance}% chance of showers today. Water only pots that feel dry 1–2 inches deep.`,
    }
  }

  if (temp >= 35 || maxTemp >= 36) {
    return {
      tone: 'heat',
      title: 'Hot day — water early or in the evening',
      tip: `High of ${maxTemp}°C expected. Avoid midday watering, shift shade-loving plants out of harsh sun, and check herbs like Mint.`,
    }
  }

  if (temp >= 28 && humidity < 40) {
    return {
      tone: 'heat',
      title: 'Warm and dry air today',
      tip: 'Check thirsty herbs and flowers before evening. A light mist helps indoor foliage stay fresh.',
    }
  }

  if (humidity >= 80) {
    return {
      tone: 'humid',
      title: 'High humidity — watch for leaf fungus',
      tip: 'Water directly at the soil base instead of wetting leaves, and keep pots spaced for airflow.',
    }
  }

  if (temp < 16) {
    return {
      tone: 'cool',
      title: 'Cool weather — ease up on watering',
      tip: 'Plants drink less water when it is cool. Wait until the top soil dries before watering again.',
    }
  }

  return {
    tone: 'good',
    title: 'Great day for normal plant care',
    tip: 'Weather looks balanced. Check the top inch of soil before watering your pots.',
  }
}
