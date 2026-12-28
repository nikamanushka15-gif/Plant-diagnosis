import { useState, useRef, useEffect } from 'react'
import {
  Search,
  Camera,
  ImagePlus,
  Loader2,
  ArrowLeft,
  Sprout,
  AlertCircle,
  Check,
  Sun,
  Droplet,
  Layers,
  Heart,
  Sparkles,
  Mic,
  MicOff,
  X,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { resolveSearchTerm } from './plantAliases'
import { prepareImageDataUrl } from './imageUtils'
import { INDIAN_PLANTS, searchLocalPlants } from './data/indianPlants'
import { useOpenPlantPhoto } from './wikimediaPhoto'
import PlantReminderOffer from './PlantReminderOffer'
import { getEdgeFunctionError } from './edgeFunctionUtils'
import { useVoiceSearch } from './useVoiceSearch'

const QUICK_SEARCHES = ['Tulsi', 'Rose', 'Mogra', 'Hibiscus', 'Mint', 'Aloe Vera']
const CATEGORIES = [
  'All',
  'Herbs & Medicinal',
  'Flowers',
  'Indoor & Foliage',
  'Fruits & Vegetables',
]

function isUpgradePlaceholder(value) {
  return (
    typeof value === 'string' &&
    /upgrade\s+plans?|premium|subscription-api-pricing/i.test(value)
  )
}

function cleanText(value, fallback = 'Not available') {
  if (!value) return fallback
  if (Array.isArray(value)) {
    const filtered = value.filter((item) => item && !isUpgradePlaceholder(item))
    return filtered.length > 0 ? filtered.join(', ') : fallback
  }
  if (isUpgradePlaceholder(value)) return 'Not available on free plan'
  return String(value)
}

function cleanImageUrl(url) {
  if (!url || typeof url !== 'string') return ''
  if (/upgrade_access|subscription-api-pricing/i.test(url)) return ''
  return url
}

function PlantThumb({ src, alt, className, iconSize = 'w-7 h-7' }) {
  const [failedSrc, setFailedSrc] = useState('')
  const validSrc = cleanImageUrl(src)

  if (!validSrc || failedSrc === validSrc) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-sage to-[#d4e5d7] text-forest/60 ${className}`}
        aria-label={alt}
      >
        <Sprout className={iconSize} />
      </div>
    )
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      onError={() => setFailedSrc(validSrc)}
      className={`object-cover ${className}`}
    />
  )
}

function LocalPlantThumb({ plant, className, loadRemote = true, iconSize }) {
  const openPhoto = useOpenPlantPhoto(loadRemote ? plant : null)
  return (
    <PlantThumb
      src={openPhoto?.url || ''}
      alt={plant.englishName}
      className={className}
      iconSize={iconSize}
    />
  )
}

function LocalPlantDetails({
  plant,
  onBack,
  onAdd,
  adding,
  addedMsg,
  addErrorMsg,
  reminderOfferNode,
}) {
  const openPhoto = useOpenPlantPhoto(plant)
  const displayMarathi = plant.marathiAliases?.[0]
    ? `${plant.marathiAliases[0].replace(/\b\w/g, (c) => c.toUpperCase())} / ${plant.marathiName}`
    : plant.marathiName

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] inline-flex items-center gap-1.5 text-sm font-medium text-forest bg-sage/80 px-3.5 py-1.5 rounded-full hover:bg-sage transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to results
        </button>
        <button
          type="button"
          onClick={onBack}
          aria-label="Close plant details"
          title="Close"
          className="shrink-0 w-10 h-10 rounded-full bg-linen text-forest border border-border-soft flex items-center justify-center hover:bg-forest hover:text-white transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative rounded-[20px] overflow-hidden border border-border-soft bg-sage/40">
        <PlantThumb
          src={openPhoto?.url || ''}
          alt={plant.englishName}
          className="w-full h-56 sm:h-64"
          iconSize="w-12 h-12"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="text-[11px] font-semibold bg-white/95 text-forest px-2.5 py-1 rounded-full shadow-sm">
            Local Guide
          </span>
          <span className="text-[11px] font-medium bg-forest/85 text-white px-2.5 py-1 rounded-full shadow-sm">
            {plant.category}
          </span>
        </div>
      </div>

      {openPhoto && (
        <p className="text-[11px] text-moss mt-1.5 truncate">
          Photo: {openPhoto.credit} ({openPhoto.license})
        </p>
      )}

      <div className="mt-3 mb-4">
        <h3 className="font-display text-2xl sm:text-3xl font-normal text-forest break-words leading-tight">
          {plant.englishName}
        </h3>
        <p className="text-sm font-medium text-bark/80 mt-0.5">{displayMarathi}</p>
        <p className="text-xs text-moss italic">{plant.scientificName}</p>
      </div>

      {/* 2x2 Care Tile Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
        <div className="bg-gold-soft/75 border border-gold/25 rounded-[16px] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#7d5526] uppercase tracking-wide mb-1">
            <Sun className="w-4 h-4 text-gold" />
            Sunlight
          </div>
          <p className="text-sm text-bark break-words">{plant.sunlight}</p>
        </div>

        <div className="bg-sage/65 border border-sage-strong rounded-[16px] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-forest uppercase tracking-wide mb-1">
            <Droplet className="w-4 h-4 text-leaf" />
            Water
          </div>
          <p className="text-sm text-bark break-words">{plant.water}</p>
        </div>

        <div className="bg-terracotta-soft/65 border border-terracotta/20 rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-terracotta uppercase tracking-wide mb-1">
            <Layers className="w-4 h-4 text-terracotta" />
            Soil
          </div>
          <p className="text-sm text-bark break-words">{plant.soil}</p>
        </div>

        <div className="bg-sage/65 border border-sage-strong rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-forest uppercase tracking-wide mb-1">
            <Heart className="w-4 h-4 text-rose-500" />
            Benefits
          </div>
          <p className="text-sm text-bark break-words">{plant.benefits}</p>
        </div>
      </div>

      {Array.isArray(plant.careTips) && plant.careTips.length > 0 && (
        <div className="bg-linen/80 border border-border-soft rounded-2xl p-4">
          <p className="font-semibold text-sm text-forest flex items-center gap-1.5 mb-2">
            <Sparkles className="w-4 h-4 text-leaf" />
            Care Tips
          </p>
          <ul className="space-y-1.5 text-sm text-bark/90">
            {plant.careTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 break-words">
                <span className="w-1.5 h-1.5 rounded-full bg-leaf shrink-0 mt-2" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          onAdd({
            plant_name: plant.englishName,
            scientific_name: plant.scientificName,
            image_url: openPhoto?.url || '',
            watering: plant.water,
            sunlight: plant.sunlight,
          })
        }
        disabled={adding || Boolean(addedMsg)}
        className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-forest text-white font-semibold py-3 rounded-2xl hover:bg-forest-dark active:scale-[0.99] disabled:opacity-75 mt-4 transition shadow-sm"
      >
        {adding ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Adding...
          </>
        ) : addedMsg ? (
          <>
            <Check className="w-4 h-4" />
            {addedMsg}
          </>
        ) : (
          'Add to My Garden'
        )}
      </button>

      {addErrorMsg && (
        <p className="text-terracotta mt-2 text-sm text-center">{addErrorMsg}</p>
      )}
      {reminderOfferNode}
    </div>
  )
}

export default function PlantSearch({
  user,
  onPlantAdded,
  onRemindersChanged,
  onGoToReminders,
  onGoToQuiz,
  initialLocalPlant = null,
  onClearInitialPlant,
}) {
  const [query, setQuery] = useState('')
  const [localResults, setLocalResults] = useState([])
  const [perenualResults, setPerenualResults] = useState([])
  const [resultSource, setResultSource] = useState(null) // 'local' | 'perenual' | null
  const [selectedLocal, setSelectedLocal] = useState(initialLocalPlant)
  const [selectedPerenual, setSelectedPerenual] = useState(null)
  const [activeCategory, setActiveCategory] = useState('All')
  const [browsingAll, setBrowsingAll] = useState(false)
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState(false)
  const [searched, setSearched] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [addedMsg, setAddedMsg] = useState('')
  const [addErrorMsg, setAddErrorMsg] = useState('')
  const [reminderTarget, setReminderTarget] = useState(null)
  const cameraInputRef = useRef(null)
  const galleryInputRef = useRef(null)

  const clearView = () => {
    setErrorMsg('')
    setAddedMsg('')
    setAddErrorMsg('')
    setLocalResults([])
    setPerenualResults([])
    setResultSource(null)
    setSelectedLocal(null)
    setSelectedPerenual(null)
    setReminderTarget(null)
    setBrowsingAll(false)
    setActiveCategory('All')
    setSearched(false)
    onClearInitialPlant?.()
  }

  const runPerenualFallback = async (rawTerm, labelForNoResult) => {
    const searchTerm = resolveSearchTerm(rawTerm)
    const { data, error } = await supabase.functions.invoke('perenual-proxy', {
      body: {
        action: 'search',
        query: searchTerm,
      },
    })
    if (error) {
      const msg = await getEdgeFunctionError(error, 'Search failed. Please try again.')
      throw new Error(msg)
    }
    const list = Array.isArray(data?.data) ? data.data : []
    setPerenualResults(list)
    setResultSource('perenual')
    setSearched(true)

    if (list.length === 0) {
      setErrorMsg(
        labelForNoResult
          ? `Identified as "${labelForNoResult}", but no care info was found.`
          : `No plants found for "${rawTerm}". Try another name.`
      )
    }
  }

  const searchLocalFirst = async (rawTerm, labelForNoResult) => {
    const matches = searchLocalPlants(rawTerm)
    if (matches.length > 0) {
      setLocalResults(matches)
      setResultSource('local')
      setSearched(true)
      if (matches.length === 1) {
        setSelectedLocal(matches[0])
      }
      return
    }

    await runPerenualFallback(rawTerm, labelForNoResult)
  }

  const handlePhotoSearch = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose an image file.')
      return
    }

    setLoading(true)
    clearView()

    try {
      const dataUrl = await prepareImageDataUrl(file)

      const { data: idData, error: idError } = await supabase.functions.invoke(
        'plant-identify',
        {
          body: {
            image: dataUrl,
            mode: 'identify',
          },
        }
      )

      if (idError) {
        const msg = await getEdgeFunctionError(
          idError,
          'Could not identify plant from photo.'
        )
        throw new Error(msg)
      }

      const topSuggestion = idData?.result?.classification?.suggestions?.[0]
      const identifiedName = topSuggestion?.name
      if (!identifiedName) {
        throw new Error('Could not identify plant clearly. Try a clearer photo in good light.')
      }

      setQuery(identifiedName)
      await searchLocalFirst(identifiedName, identifiedName)
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Could not search by photo. Please try again.')
    }
    setLoading(false)
  }

  const executeTextSearch = async (rawQuery) => {
    if (!rawQuery.trim()) return
    setLoading(true)
    clearView()

    try {
      await searchLocalFirst(rawQuery)
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Something went wrong. Please try again.')
    }
    setLoading(false)
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    await executeTextSearch(query)
  }

  const voice = useVoiceSearch({
    lang: 'mr-IN',
    onResult: (spokenText) => {
      setQuery(spokenText)
      executeTextSearch(spokenText)
    },
  })

  const handleBrowseAll = () => {
    clearView()
    setQuery('')
    setLocalResults(INDIAN_PLANTS)
    setResultSource('local')
    setBrowsingAll(true)
    setActiveCategory('All')
    setSearched(true)
  }

  const handleSelectPerenual = async (plantId) => {
    setLoading(true)
    setSelectedPerenual(null)
    setAddedMsg('')
    setAddErrorMsg('')
    setErrorMsg('')

    try {
      const { data, error } = await supabase.functions.invoke('perenual-proxy', {
        body: {
          action: 'details',
          plantId,
        },
      })
      if (error) {
        const msg = await getEdgeFunctionError(error, 'Could not load plant details.')
        throw new Error(msg)
      }
      setSelectedPerenual(data)
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Could not load plant details.')
    }
    setLoading(false)
  }

  const insertIntoGarden = async (payload) => {
    if (adding) return
    setAdding(true)
    setAddedMsg('')
    setAddErrorMsg('')

    const { error } = await supabase.from('my_garden').insert({
      user_id: user.id,
      plant_name: payload.plant_name,
      scientific_name: payload.scientific_name || '',
      image_url: payload.image_url || '',
      watering: payload.watering || '',
      sunlight: payload.sunlight || '',
    })

    if (error) {
      console.error('my_garden insert error:', error)
      const parts = [
        error.code ? `[${error.code}]` : null,
        error.message || 'Unknown error',
        error.details ? `Details: ${error.details}` : null,
        error.hint ? `Hint: ${error.hint}` : null,
      ].filter(Boolean)
      setAddErrorMsg(`Could not add plant: ${parts.join(' — ')}`)
    } else {
      setAddedMsg('Added to My Garden!')
      setReminderTarget({
        plantName: payload.plant_name,
        wateringText: payload.watering || '',
      })
      onPlantAdded?.()
    }
    setAdding(false)
  }

  const addPerenualToGarden = async () => {
    if (!selectedPerenual) return
    const safeWatering = isUpgradePlaceholder(selectedPerenual.watering)
      ? ''
      : selectedPerenual.watering || ''
    const safeSunlight = Array.isArray(selectedPerenual.sunlight)
      ? selectedPerenual.sunlight.find((s) => !isUpgradePlaceholder(s)) || ''
      : ''

    await insertIntoGarden({
      plant_name:
        selectedPerenual.common_name ||
        selectedPerenual.scientific_name?.[0] ||
        'Unknown Plant',
      scientific_name: selectedPerenual.scientific_name?.[0] || '',
      image_url: cleanImageUrl(selectedPerenual.default_image?.medium_url),
      watering: safeWatering,
      sunlight: safeSunlight,
    })
  }

  const filteredLocalResults =
    browsingAll && activeCategory !== 'All'
      ? localResults.filter((p) => p.category === activeCategory)
      : localResults

  const renderReminderOffer = () =>
    reminderTarget ? (
      <PlantReminderOffer
        key={reminderTarget.plantName}
        user={user}
        plantName={reminderTarget.plantName}
        wateringText={reminderTarget.wateringText}
        onCreated={() => onRemindersChanged?.()}
        onDismiss={() => setReminderTarget(null)}
        onGoToReminders={onGoToReminders}
      />
    ) : null

  const showingDetails = Boolean(selectedLocal || selectedPerenual)

  // Allow Escape key to close the active plant detail panel
  useEffect(() => {
    if (!showingDetails) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault()
        if (reminderTarget) {
          setReminderTarget(null)
        } else if (selectedLocal) {
          setSelectedLocal(null)
          setAddedMsg('')
          setAddErrorMsg('')
          onClearInitialPlant?.()
        } else if (selectedPerenual) {
          setSelectedPerenual(null)
          setAddedMsg('')
          setAddErrorMsg('')
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showingDetails, reminderTarget, selectedLocal, selectedPerenual, onClearInitialPlant])

  return (
    <div className="garden-card rounded-[20px] p-5 sm:p-7 w-full">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-11 h-11 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
          <Search className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
            Search Plants
          </h2>
          <p className="text-sm text-moss mt-0.5">
            Search 50 Indian home garden plants instantly in Marathi or English, or search by photo.
          </p>
        </div>
      </div>

      {/* Pill Search Bar (+ Marathi voice search when browser supports it) */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-moss absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="e.g. Tulsi, Rose, Mint (Marathi works too)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-linen/70 border border-border-soft rounded-full text-bark placeholder:text-moss/65 focus:outline-none focus:ring-2 focus:ring-leaf/40 focus:border-leaf"
          />
        </div>
        {voice.supported && (
          <button
            type="button"
            onClick={voice.toggle}
            disabled={loading}
            aria-label={voice.listening ? 'Stop Marathi voice search' : 'Search by Marathi voice'}
            title="Marathi voice search (mr-IN)"
            className={`shrink-0 w-[46px] h-[46px] rounded-full flex items-center justify-center border transition ${
              voice.listening
                ? 'bg-terracotta text-white border-terracotta animate-pulse shadow-sm'
                : 'bg-sage text-forest border-sage-strong hover:bg-sage-strong/80'
            }`}
          >
            {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="shrink-0 min-h-[46px] inline-flex items-center justify-center gap-1.5 bg-forest text-white font-semibold px-4 sm:px-5 py-2.5 rounded-full hover:bg-forest-dark disabled:opacity-50 transition shadow-sm"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Search</span>}
        </button>
      </form>

      {voice.listening && (
        <p className="mb-3 text-xs font-semibold text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-xl px-3 py-2 flex items-center gap-2">
          <Mic className="w-3.5 h-3.5 shrink-0 animate-pulse" />
          Listening in Marathi... Speak a plant name.
        </p>
      )}

      {voice.voiceError && (
        <p className="mb-3 text-xs text-[#7d5526] bg-gold-soft border border-gold/30 rounded-[12px] px-3 py-2">
          {voice.voiceError}
        </p>
      )}

      {/* Quick Chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-4">
        {QUICK_SEARCHES.map((term) => (
          <button
            key={term}
            type="button"
            disabled={loading}
            onClick={() => {
              setQuery(term)
              executeTextSearch(term)
            }}
            className="shrink-0 text-xs font-medium bg-sage/75 text-forest border border-sage-strong px-3.5 py-2 rounded-full hover:bg-sage disabled:opacity-50 transition"
          >
            {term}
          </button>
        ))}
        <button
          type="button"
          disabled={loading}
          onClick={handleBrowseAll}
          className="shrink-0 text-xs font-semibold bg-white text-leaf border border-leaf/40 px-3.5 py-2 rounded-full hover:bg-sage/60 disabled:opacity-50 transition"
        >
          Browse all 50
        </button>
        {onGoToQuiz && (
          <button
            type="button"
            disabled={loading}
            onClick={onGoToQuiz}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-medium bg-gold-soft text-[#7d5526] border border-gold/35 px-3.5 py-2 rounded-full hover:bg-gold/15 disabled:opacity-50 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Plant Quiz
          </button>
        )}
      </div>

      {/* Photo Search Strip */}
      <div className="mb-4 pt-3.5 border-t border-border-soft">
        <p className="text-xs font-semibold text-moss uppercase tracking-wider mb-2">
          Or search by photo
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="min-h-[44px] flex items-center justify-center gap-2 bg-leaf text-white text-sm font-semibold px-3 py-2 rounded-2xl cursor-pointer hover:bg-leaf-hover active:scale-[0.98] transition shadow-sm">
            <Camera className="w-4 h-4 shrink-0" />
            <span>Take Photo</span>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSearch}
              className="hidden"
            />
          </label>
          <label className="min-h-[44px] flex items-center justify-center gap-2 bg-sage text-forest border border-sage-strong text-sm font-semibold px-3 py-2 rounded-2xl cursor-pointer hover:bg-sage-strong/70 active:scale-[0.98] transition">
            <ImagePlus className="w-4 h-4 shrink-0" />
            <span>From Gallery</span>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSearch}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-8 text-sm font-medium text-forest">
          <Loader2 className="w-5 h-5 animate-spin text-leaf" />
          <span>Searching...</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-3 flex items-start gap-2.5 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-2xl p-3.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="break-words">{errorMsg}</p>
        </div>
      )}

      {/* Local 50-plant results */}
      {!loading && !showingDetails && resultSource === 'local' && localResults.length > 0 && (
        <div className="space-y-3 mt-3">
          {browsingAll && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border transition ${
                      isActive
                        ? 'bg-forest text-white border-forest'
                        : 'bg-linen text-moss border-border-soft hover:bg-sage hover:text-forest'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-moss px-0.5">
            <span>
              {filteredLocalResults.length}{' '}
              {filteredLocalResults.length === 1 ? 'plant' : 'plants'} found
            </span>
            <span className="font-semibold text-forest bg-sage border border-sage-strong px-2.5 py-0.5 rounded-full">
              Local Guide
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-0.5">
            {filteredLocalResults.map((plant) => (
              <button
                key={plant.id}
                type="button"
                onClick={() => {
                  setSelectedLocal(plant)
                  setAddedMsg('')
                  setAddErrorMsg('')
                }}
                className="text-left bg-linen/50 border border-border-soft rounded-2xl overflow-hidden hover:border-sage-strong hover:bg-white hover:shadow-md transition flex sm:flex-col items-stretch"
              >
                <LocalPlantThumb
                  plant={plant}
                  loadRemote={filteredLocalResults.length <= 12}
                  className="w-24 h-24 sm:w-full sm:h-32 shrink-0"
                  iconSize="w-7 h-7"
                />
                <div className="p-3 min-w-0 flex-1 flex flex-col justify-center">
                  <span className="text-[10px] font-semibold text-leaf uppercase tracking-wide">
                    {plant.category.split(' ')[0]}
                  </span>
                  <p className="font-semibold text-sm text-bark truncate mt-0.5">
                    {plant.englishName}{' '}
                    <span className="text-xs font-normal text-moss">
                      ({plant.marathiName})
                    </span>
                  </p>
                  <p className="text-[11px] text-moss italic truncate">
                    {plant.scientificName}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Perenual fallback results */}
      {!loading && !showingDetails && resultSource === 'perenual' && perenualResults.length > 0 && (
        <div className="space-y-2.5 mt-3">
          <div className="flex items-center justify-between text-xs text-moss px-0.5">
            <span>No local match — showing Perenual results</span>
            <span className="font-medium text-forest bg-sage border border-sage-strong px-2.5 py-0.5 rounded-full">
              Perenual
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {perenualResults.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPerenual(p.id)}
                className="text-left bg-linen/50 border border-border-soft rounded-2xl overflow-hidden hover:border-sage-strong hover:bg-white hover:shadow-md transition flex sm:flex-col items-stretch"
              >
                <PlantThumb
                  src={p.default_image?.thumbnail}
                  alt={p.common_name || 'Plant'}
                  className="w-20 h-20 sm:w-full sm:h-32 shrink-0"
                />
                <div className="p-3 min-w-0 flex flex-col justify-center">
                  <p className="font-semibold text-sm text-bark truncate">
                    {p.common_name || 'Unnamed plant'}
                  </p>
                  {p.scientific_name?.[0] && (
                    <p className="text-xs text-moss italic truncate">
                      {p.scientific_name[0]}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {!loading &&
        !showingDetails &&
        searched &&
        localResults.length === 0 &&
        perenualResults.length === 0 &&
        !errorMsg && (
          <p className="text-sm text-moss text-center py-6 bg-linen/70 rounded-2xl">
            No results found.
          </p>
        )}

      {/* Local plant detail view */}
      {selectedLocal && (
        <LocalPlantDetails
          plant={selectedLocal}
          onBack={() => {
            setSelectedLocal(null)
            setAddedMsg('')
            setAddErrorMsg('')
            setReminderTarget(null)
            onClearInitialPlant?.()
          }}
          onAdd={insertIntoGarden}
          adding={adding}
          addedMsg={addedMsg}
          addErrorMsg={addErrorMsg}
          reminderOfferNode={renderReminderOffer()}
        />
      )}

      {/* Perenual plant detail view */}
      {selectedPerenual && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={() => {
                setSelectedPerenual(null)
                setAddedMsg('')
                setAddErrorMsg('')
                setReminderTarget(null)
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 text-sm font-medium text-forest bg-sage/80 px-3.5 py-1.5 rounded-full hover:bg-sage transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to results
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedPerenual(null)
                setAddedMsg('')
                setAddErrorMsg('')
                setReminderTarget(null)
              }}
              aria-label="Close plant details"
              title="Close"
              className="shrink-0 w-10 h-10 rounded-full bg-linen text-forest border border-border-soft flex items-center justify-center hover:bg-forest hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative rounded-[20px] overflow-hidden border border-border-soft mb-3">
            <PlantThumb
              src={selectedPerenual.default_image?.medium_url}
              alt={selectedPerenual.common_name || 'Plant'}
              className="w-full h-56"
              iconSize="w-12 h-12"
            />
            <span className="absolute top-3 left-3 text-[11px] font-medium bg-white/95 text-forest px-2.5 py-1 rounded-full shadow-sm">
              Perenual
            </span>
          </div>

          <h3 className="font-display text-2xl sm:text-3xl font-normal text-forest break-words">
            {selectedPerenual.common_name}
          </h3>
          {selectedPerenual.scientific_name?.[0] && (
            <p className="text-sm text-moss italic mb-3">
              {selectedPerenual.scientific_name[0]}
            </p>
          )}

          <div className="space-y-2 text-sm text-bark bg-sage/55 border border-sage-strong rounded-2xl p-4">
            <p>
              <strong>Watering:</strong> {cleanText(selectedPerenual.watering)}
            </p>
            <p>
              <strong>Sunlight:</strong> {cleanText(selectedPerenual.sunlight)}
            </p>
            <p>
              <strong>Cycle:</strong> {cleanText(selectedPerenual.cycle)}
            </p>
            {selectedPerenual.description && !isUpgradePlaceholder(selectedPerenual.description) && (
              <p className="pt-2.5 border-t border-sage-strong leading-relaxed break-words">
                {selectedPerenual.description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={addPerenualToGarden}
            disabled={adding || Boolean(addedMsg)}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-forest text-white font-semibold py-3 rounded-2xl hover:bg-forest-dark active:scale-[0.99] disabled:opacity-75 mt-4 transition shadow-sm"
          >
            {adding ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Adding...
              </>
            ) : addedMsg ? (
              <>
                <Check className="w-4 h-4" />
                {addedMsg}
              </>
            ) : (
              'Add to My Garden'
            )}
          </button>

          {addErrorMsg && (
            <p className="text-terracotta mt-2 text-sm text-center">{addErrorMsg}</p>
          )}
          {renderReminderOffer()}
        </div>
      )}
    </div>
  )
}
