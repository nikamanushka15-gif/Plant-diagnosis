import { useState, useEffect } from 'react'

const CACHE_PREFIX = 'plant_wiki_photo_v1_'
const OPEN_LICENSE_RE = /^(public domain|pd|cc0|cc[- ]?by([- ]?sa)?)/i

const memoryCache = new Map()

function readCache(key) {
  if (memoryCache.has(key)) return memoryCache.get(key)
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key)
    if (raw) {
      const parsed = JSON.parse(raw)
      memoryCache.set(key, parsed)
      return parsed
    }
  } catch {
    // Ignore storage access errors
  }
  return undefined
}

function writeCache(key, value) {
  memoryCache.set(key, value)
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

function stripHtml(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Fetches a free, openly licensed (CC / Public Domain) plant photo from Wikimedia Commons.
 * Requires no API key or payment. Returns null if offline, unverified license, or not found.
 */
export async function fetchOpenPlantPhoto(scientificName, fallbackName) {
  const key = (scientificName || fallbackName || '').trim().toLowerCase()
  if (!key) return null

  const cached = readCache(key)
  if (cached !== undefined) return cached

  const titles = [scientificName, fallbackName].filter(Boolean)

  for (const title of titles) {
    try {
      const url =
        `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}` +
        `&redirects=1&prop=pageimages&piprop=thumbnail|name&pithumbsize=600&format=json&origin=*`

      const res = await fetch(url)
      if (!res.ok) continue
      const data = await res.json()
      const pages = Object.values(data?.query?.pages || {})
      const page = pages[0]
      const pageImageName = page?.pageimage
      const thumbUrl = page?.thumbnail?.source
      if (!pageImageName || !thumbUrl) continue

      // Verify image license on Wikimedia Commons before displaying
      const fileTitle = pageImageName.startsWith('File:')
        ? pageImageName
        : `File:${pageImageName}`
      const metaUrl =
        `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}` +
        `&prop=imageinfo&iiprop=extmetadata&format=json&origin=*`

      const metaRes = await fetch(metaUrl)
      if (!metaRes.ok) continue
      const metaData = await metaRes.json()
      const metaPages = Object.values(metaData?.query?.pages || {})
      const ext = metaPages[0]?.imageinfo?.[0]?.extmetadata
      const license = stripHtml(ext?.LicenseShortName?.value)
      const artist = stripHtml(ext?.Artist?.value)

      if (!OPEN_LICENSE_RE.test(license)) {
        continue
      }

      const result = {
        url: thumbUrl,
        credit: artist ? `${artist} · Wikimedia Commons` : 'Wikimedia Commons',
        license,
      }
      writeCache(key, result)
      return result
    } catch {
      // Network offline or CORS/API hiccup — cleanly fall back to icon
    }
  }

  writeCache(key, null)
  return null
}

export function useOpenPlantPhoto(localPlant) {
  const staticUrl = localPlant?.photo || ''
  const sci = localPlant?.scientificName || ''
  const eng = localPlant?.englishName || ''
  const cacheKey = (sci || eng).trim().toLowerCase()

  const [photoState, setPhotoState] = useState({ key: '', data: null })

  useEffect(() => {
    if (!localPlant || staticUrl || !cacheKey) return
    let active = true

    fetchOpenPlantPhoto(sci, eng).then((data) => {
      if (active) setPhotoState({ key: cacheKey, data })
    })

    return () => {
      active = false
    }
  }, [localPlant, staticUrl, sci, eng, cacheKey])

  if (!localPlant) return null
  if (staticUrl) {
    return {
      url: staticUrl,
      credit: localPlant.photoCredit || 'Wikimedia Commons',
      license: localPlant.photoLicense || 'Open license',
    }
  }
  return photoState.key === cacheKey ? photoState.data : null
}
