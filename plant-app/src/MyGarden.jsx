import { useState, useEffect } from 'react'
import { Trash2, Droplet, Sun, Sprout, AlertCircle, Search, BookOpen, Plus } from 'lucide-react'
import { supabase } from './supabaseClient'
import PlantDiary from './PlantDiary'
import { getHealthStatusMeta } from './healthStatus'

function GardenImage({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState('')

  if (!src || failedSrc === src) {
    return (
      <div className="w-full aspect-[4/3] bg-sage text-forest/45 flex flex-col items-center justify-center gap-1.5">
        <Sprout className="w-11 h-11" />
        <span className="text-xs font-medium text-moss">No photo</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      className="w-full aspect-[4/3] object-cover"
    />
  )
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'healthy', label: 'Healthy' },
  { id: 'recovering', label: 'Recovering' },
  { id: 'sick', label: 'Sick' },
]

export default function MyGarden({ user, refreshKey = 0, onGoToSearch }) {
  const [savedPlants, setSavedPlants] = useState([])
  const [latestStatuses, setLatestStatuses] = useState({})
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [localReload, setLocalReload] = useState(0)
  const [activeDiaryPlant, setActiveDiaryPlant] = useState(null)

  useEffect(() => {
    let active = true

    const loadGarden = async () => {
      const { data, error } = await supabase
        .from('my_garden')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        console.error(error)
        setErrorMsg('Could not load your garden.')
      } else {
        setSavedPlants(data || [])
        setErrorMsg('')

        // Best-effort fetch of latest health status per plant (safe if SQL not run yet)
        const { data: statusRows, error: statusErr } = await supabase
          .from('plant_diary')
          .select('garden_plant_id, health_status, entry_date, created_at')
          .eq('user_id', user.id)
          .not('health_status', 'is', null)
          .order('entry_date', { ascending: false })
          .order('created_at', { ascending: false })

        if (active && !statusErr && Array.isArray(statusRows)) {
          const map = {}
          for (const row of statusRows) {
            if (!map[row.garden_plant_id]) {
              map[row.garden_plant_id] = row.health_status
            }
          }
          setLatestStatuses(map)
        }
      }
      setLoading(false)
    }

    loadGarden()
    return () => {
      active = false
    }
  }, [user.id, refreshKey, localReload])

  const removePlant = async (id, name) => {
    if (!window.confirm(`Remove "${name}" from your garden?`)) return
    setErrorMsg('')

    // Best-effort cleanup of private diary photos before cascading row delete
    try {
      const { data: diaryPhotos } = await supabase
        .from('plant_diary')
        .select('photo_path')
        .eq('user_id', user.id)
        .eq('garden_plant_id', id)
      const paths = (diaryPhotos || []).map((d) => d.photo_path).filter(Boolean)
      if (paths.length > 0) {
        await supabase.storage.from('plant-diary').remove(paths)
      }
    } catch {
      // If plant_diary isn't created yet, never block plant deletion
    }

    const { error } = await supabase.from('my_garden').delete().eq('id', id)
    if (error) {
      console.error(error)
      setErrorMsg('Could not remove plant. Please try again.')
    } else {
      setLocalReload((k) => k + 1)
    }
  }

  if (activeDiaryPlant) {
    return (
      <PlantDiary
        user={user}
        plant={activeDiaryPlant}
        onBack={() => setActiveDiaryPlant(null)}
        onStatusChanged={() => setLocalReload((k) => k + 1)}
      />
    )
  }

  const visiblePlants =
    statusFilter === 'all'
      ? savedPlants
      : savedPlants.filter((p) => latestStatuses[p.id] === statusFilter)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-leaf mb-1">
            Personal Collection
          </p>
          <h2 className="font-display text-3xl font-normal text-forest leading-tight">
            My Garden
          </h2>
          <p className="text-sm text-moss mt-1">
            {savedPlants.length > 0
              ? `${savedPlants.length} ${savedPlants.length === 1 ? 'plant' : 'plants'} growing in your collection.`
              : 'Your saved plants appear here.'}
          </p>
        </div>

        {onGoToSearch && (
          <button
            type="button"
            onClick={onGoToSearch}
            className="min-h-[44px] inline-flex items-center gap-1.5 bg-forest text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-forest-dark transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Plant
          </button>
        )}
      </div>

      {/* Category / Health Filter Pills */}
      {savedPlants.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.id
            const count =
              opt.id === 'all'
                ? savedPlants.length
                : savedPlants.filter((p) => latestStatuses[p.id] === opt.id).length
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`shrink-0 min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium border transition ${
                  active
                    ? 'bg-forest text-white border-forest shadow-sm'
                    : 'bg-white text-moss border-border-soft hover:bg-sage/60 hover:text-forest'
                }`}
              >
                {opt.label} ({count})
              </button>
            )
          })}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-[16px] p-3.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {loading ? (
        <div className="garden-card rounded-[20px] p-12 text-center text-sm text-moss">
          Loading your garden...
        </div>
      ) : savedPlants.length === 0 ? (
        <div className="garden-card rounded-[22px] py-14 px-6 text-center">
          <div className="w-16 h-16 rounded-[18px] bg-sage text-forest flex items-center justify-center mx-auto mb-4">
            <Sprout className="w-8 h-8" />
          </div>
          <p className="font-display text-2xl font-normal text-forest">
            Your garden is empty
          </p>
          <p className="text-sm text-moss mt-1.5 mb-6 max-w-xs mx-auto leading-relaxed">
            Add plants from Search and they will show up here with quick care notes.
          </p>
          {onGoToSearch && (
            <button
              type="button"
              onClick={onGoToSearch}
              className="min-h-[46px] inline-flex items-center gap-2 bg-forest text-white text-sm font-medium px-6 py-2.5 rounded-full hover:bg-forest-dark transition shadow-sm"
            >
              <Search className="w-4 h-4" />
              Search Plants
            </button>
          )}
        </div>
      ) : visiblePlants.length === 0 ? (
        <div className="garden-card rounded-[20px] py-10 px-6 text-center">
          <p className="text-sm font-medium text-bark">
            No {statusFilter} plants right now.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="mt-3 min-h-[38px] text-xs font-medium text-forest bg-sage px-4 py-1.5 rounded-full hover:bg-sage-strong/60 transition"
          >
            Show all plants
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visiblePlants.map((plant) => {
            const statusMeta = getHealthStatusMeta(latestStatuses[plant.id])
            return (
              <article
                key={plant.id}
                className="garden-card garden-card-hover rounded-[20px] overflow-hidden flex flex-col"
              >
                <div className="relative">
                  <GardenImage src={plant.image_url} alt={plant.plant_name} />
                  {statusMeta && (
                    <span
                      className={`absolute top-3 right-3 inline-flex items-center gap-1.5 text-[11px] font-medium border px-2.5 py-0.5 rounded-full shadow-sm ${statusMeta.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                      {statusMeta.label}
                    </span>
                  )}
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <h3 className="font-display text-xl font-normal text-forest truncate">
                    {plant.plant_name}
                  </h3>
                  {plant.scientific_name && (
                    <p className="text-xs italic text-moss mb-3.5 truncate">
                      {plant.scientific_name}
                    </p>
                  )}

                  <div className="space-y-2 mt-auto pt-3 border-t border-border-soft text-xs text-bark/90">
                    {plant.watering && (
                      <div className="flex items-start gap-2 bg-sage/60 text-forest rounded-[12px] px-3 py-2">
                        <Droplet size={14} className="text-leaf shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{plant.watering}</span>
                      </div>
                    )}
                    {plant.sunlight && (
                      <div className="flex items-start gap-2 bg-gold-soft text-[#7d5526] rounded-[12px] px-3 py-2">
                        <Sun size={14} className="text-gold shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{plant.sunlight}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveDiaryPlant(plant)}
                      className="min-h-[42px] flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-forest rounded-[14px] py-2 hover:bg-forest-dark transition"
                    >
                      <BookOpen size={14} />
                      Diary
                    </button>
                    <button
                      type="button"
                      onClick={() => removePlant(plant.id, plant.plant_name)}
                      className="min-h-[42px] flex items-center justify-center gap-1.5 text-xs font-medium text-terracotta bg-terracotta-soft/65 border border-terracotta/25 rounded-[14px] py-2 hover:bg-terracotta hover:text-white transition"
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
