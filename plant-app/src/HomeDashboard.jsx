import { useState, useEffect } from 'react'
import {
  Camera,
  Search,
  Sprout,
  Bell,
  MapPin,
  ShoppingBag,
  MessageCircle,
  Check,
  ChevronRight,
  Droplet,
  Sun,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Repeat,
  MessageSquareText,
  User,
  CalendarDays,
  ArrowUpRight,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { getLocalDateString } from './useNotifications'
import { INDIAN_PLANTS } from './data/indianPlants'
import { useOpenPlantPhoto } from './wikimediaPhoto'
import {
  formatRepeatLabel,
  parseTaskRepeat,
  completeReminderAndScheduleNext,
} from './reminderUtils'
import WeatherCareCard from './WeatherCareCard'
import CareStreakCard from './CareStreakCard'

const FEATURED_IDS = [
  'local-tulsi',
  'local-hibiscus',
  'local-rose',
  'local-money-plant',
  'local-snake-plant',
  'local-aloe-vera',
]

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function getGreetingText(profileName) {
  const greeting = getGreeting()
  const first = String(profileName || '').trim().split(/\s+/)[0] || ''
  return first ? `${greeting}, ${first}` : greeting
}

function SpotlightPlantCard({ plant, onSelect }) {
  const openPhoto = useOpenPlantPhoto(plant)
  const [failedUrl, setFailedUrl] = useState('')
  const imgUrl = openPhoto?.url && failedUrl !== openPhoto.url ? openPhoto.url : ''

  return (
    <button
      type="button"
      onClick={() => onSelect(plant)}
      className="garden-card garden-card-hover w-full rounded-[20px] overflow-hidden text-left flex flex-col sm:flex-row lg:flex-col h-full"
    >
      <div className="relative w-full sm:w-44 lg:w-full aspect-[4/3] lg:aspect-[16/9] bg-sage flex items-center justify-center overflow-hidden shrink-0">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={plant.englishName}
            onError={() => setFailedUrl(imgUrl)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Sprout className="w-12 h-12 text-forest/45" />
        )}
        <span className="absolute top-3 left-3 text-[11px] font-medium bg-white/95 text-forest px-2.5 py-0.5 rounded-full shadow-sm">
          Featured Plant
        </span>
      </div>
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-gold">
            {plant.category}
          </p>
          <h3 className="font-display text-lg font-normal text-forest mt-0.5 leading-snug">
            {plant.englishName}
          </h3>
          <p className="text-xs text-moss mt-0.5">
            {plant.marathiName} · <span className="italic">{plant.scientificName}</span>
          </p>
          <p className="text-xs text-bark/80 mt-2 line-clamp-2 leading-relaxed">
            {plant.benefits}
          </p>
        </div>
        <div className="mt-3 pt-2.5 border-t border-border-soft flex items-center justify-between text-xs font-medium text-forest">
          <span>View care guide</span>
          <ArrowUpRight className="w-4 h-4 text-leaf" />
        </div>
      </div>
    </button>
  )
}

function FeaturedPlantCard({ plant, onSelect }) {
  const openPhoto = useOpenPlantPhoto(plant)
  const [failedUrl, setFailedUrl] = useState('')
  const imgUrl = openPhoto?.url && failedUrl !== openPhoto.url ? openPhoto.url : ''

  return (
    <button
      type="button"
      onClick={() => onSelect(plant)}
      className="garden-card garden-card-hover shrink-0 w-40 sm:w-auto text-left rounded-[18px] overflow-hidden flex flex-col"
    >
      <div className="relative w-full aspect-[4/3] bg-sage flex items-center justify-center overflow-hidden">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={plant.englishName}
            onError={() => setFailedUrl(imgUrl)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Sprout className="w-9 h-9 text-forest/45" />
        )}
        <span className="absolute top-2 left-2 text-[10px] font-medium bg-white/95 text-forest px-2 py-0.5 rounded-full shadow-sm">
          {plant.category.split(' ')[0]}
        </span>
      </div>
      <div className="p-3">
        <p className="font-display text-sm font-normal text-bark truncate">
          {plant.englishName}
        </p>
        <p className="text-[11px] text-moss truncate">{plant.marathiName}</p>
      </div>
    </button>
  )
}

function GardenSnapshotImage({ src, alt }) {
  const [failedUrl, setFailedUrl] = useState('')
  if (!src || failedUrl === src) {
    return (
      <div className="w-full h-full bg-sage flex items-center justify-center">
        <Sprout className="w-7 h-7 text-forest/45" />
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailedUrl(src)}
      className="w-full h-full object-cover"
    />
  )
}

export default function HomeDashboard({
  user,
  profile,
  gardenRefreshKey,
  remindersRefreshKey,
  onNavigate,
  onOpenFeaturedPlant,
  onRemindersChanged,
}) {
  const [reminders, setReminders] = useState([])
  const [gardenPlants, setGardenPlants] = useState([])
  const [loading, setLoading] = useState(true)
  const [markingId, setMarkingId] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let active = true

    const loadDashboard = async () => {
      const [remRes, gardenRes] = await Promise.all([
        supabase
          .from('reminders')
          .select('*')
          .eq('user_id', user.id)
          .order('reminder_date', { ascending: true }),
        supabase
          .from('my_garden')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
      ])

      if (!active) return
      if (remRes.error || gardenRes.error) {
        console.error(remRes.error || gardenRes.error)
      }
      setReminders(remRes.data || [])
      setGardenPlants(gardenRes.data || [])
      setLoading(false)
    }

    loadDashboard()
    return () => {
      active = false
    }
  }, [user.id, gardenRefreshKey, remindersRefreshKey])

  const today = getLocalDateString()
  const dueToday = reminders.filter((r) => !r.completed && r.reminder_date === today)
  const overdue = reminders.filter((r) => !r.completed && Boolean(r.reminder_date) && r.reminder_date < today)
  const completedCount = reminders.filter((r) => r.completed).length
  const urgentReminders = [...overdue, ...dueToday].slice(0, 4)
  const featuredPlants = FEATURED_IDS.map((id) =>
    INDIAN_PLANTS.find((p) => p.id === id)
  ).filter(Boolean)
  const spotlightPlant = featuredPlants[0]

  const handleQuickDone = async (reminder) => {
    setMarkingId(reminder.id)
    setErrorMsg('')
    const { error } = await completeReminderAndScheduleNext(supabase, reminder)

    if (error) {
      console.error(error)
      setErrorMsg('Could not update reminder. Please try again.')
    } else {
      onRemindersChanged?.()
    }
    setMarkingId(null)
  }

  const quickActions = [
    {
      id: 'scan',
      title: 'Scan Plant',
      subtitle: 'Check health & leaves',
      icon: Camera,
      iconBg: 'bg-sage text-forest',
    },
    {
      id: 'search',
      title: 'Find Plants',
      subtitle: '50 Indian plants + photo',
      icon: Search,
      iconBg: 'bg-sage text-leaf',
    },
    {
      id: 'garden',
      title: 'My Garden',
      subtitle: `${gardenPlants.length} saved ${gardenPlants.length === 1 ? 'plant' : 'plants'}`,
      icon: Sprout,
      iconBg: 'bg-gold-soft text-[#8a602d]',
    },
    {
      id: 'reminders',
      title: 'Care Schedule',
      subtitle: 'Watering & task alerts',
      icon: Bell,
      iconBg: 'bg-terracotta-soft text-terracotta',
    },
    {
      id: 'nurseries',
      title: 'Nearby Nurseries',
      subtitle: 'Map & directions',
      icon: MapPin,
      iconBg: 'bg-sage text-forest',
    },
    {
      id: 'shop',
      title: 'Garden Shop',
      subtitle: 'Seeds, soil & pots',
      icon: ShoppingBag,
      iconBg: 'bg-gold-soft text-[#8a602d]',
    },
    {
      id: 'help',
      title: 'WhatsApp Help',
      subtitle: 'Free expert advice',
      icon: MessageCircle,
      iconBg: 'bg-[#e3f4ea] text-[#1f6f45]',
    },
    {
      id: 'quiz',
      title: 'Plant Quiz',
      subtitle: 'Best fit for your home',
      icon: Sparkles,
      iconBg: 'bg-sage text-leaf',
    },
    {
      id: 'season',
      title: 'Season Guide',
      subtitle: 'What to plant now',
      icon: CalendarDays,
      iconBg: 'bg-gold-soft text-[#8a602d]',
    },
    {
      id: 'chat',
      title: 'Plant Chat',
      subtitle: 'Ask in Marathi or English',
      icon: MessageSquareText,
      iconBg: 'bg-sage text-forest',
    },
    {
      id: 'profile',
      title: 'My Profile',
      subtitle: 'City, language & space',
      icon: User,
      iconBg: 'bg-linen text-forest border border-border-soft',
    },
  ]

  return (
    <div className="space-y-6 lg:space-y-7">
      {/* Editorial Welcome Header + My Garden Overview & Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Welcome & Garden Overview */}
        <section className="lg:col-span-8 bg-forest text-white rounded-[22px] p-5 sm:p-6 shadow-[0_10px_28px_rgba(24,63,50,0.14)] relative overflow-hidden flex flex-col justify-center gap-5">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gold/65" />
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -right-10 -bottom-12 w-56 h-56 text-white/[0.06]"
            fill="currentColor"
          >
            <path d="M100 10C55 40 30 95 45 155c60 15 115-10 145-55C190 45 145 20 100 10zm0 25c28 18 55 45 65 78-35 12-70 8-100-10-4-28 8-54 35-68z" />
          </svg>

          <div className="relative z-10">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-gold mb-1.5">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-normal leading-tight text-white">
              {getGreetingText(profile?.full_name)}
            </h2>
            <p className="text-sm text-white/80 mt-1.5 max-w-lg leading-relaxed">
              {overdue.length > 0
                ? `You have ${overdue.length} overdue and ${dueToday.length} task${dueToday.length === 1 ? '' : 's'} due today.`
                : dueToday.length > 0
                ? `${dueToday.length} plant care task${dueToday.length === 1 ? '' : 's'} waiting for you today.`
                : 'Your garden is calm and thriving today.'}
            </p>
          </div>

          {/* Plant Health & Garden Statistics */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('garden')}
              className="text-left bg-white/10 hover:bg-white/16 border border-white/15 rounded-[16px] p-3.5 transition"
            >
              <p className="font-display text-2xl leading-none text-white">
                {loading ? '—' : gardenPlants.length}
              </p>
              <p className="text-[11px] text-sage-strong mt-1.5">Plants Saved</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="text-left bg-white/10 hover:bg-white/16 border border-white/15 rounded-[16px] p-3.5 transition"
            >
              <p className="font-display text-2xl leading-none text-white">
                {loading ? '—' : dueToday.length}
              </p>
              <p className="text-[11px] text-sage-strong mt-1.5">Due Today</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="text-left bg-white/10 hover:bg-white/16 border border-white/15 rounded-[16px] p-3.5 transition"
            >
              <p className="font-display text-2xl leading-none text-white">
                {loading ? '—' : overdue.length}
              </p>
              <p className="text-[11px] text-sage-strong mt-1.5">Overdue</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="text-left bg-white/10 hover:bg-white/16 border border-white/15 rounded-[16px] p-3.5 transition"
            >
              <p className="font-display text-2xl leading-none text-gold">
                {loading ? '—' : completedCount}
              </p>
              <p className="text-[11px] text-sage-strong mt-1.5">Tasks Done</p>
            </button>
          </div>
        </section>

        {/* Featured Plant Spotlight */}
        {spotlightPlant && (
          <div className="lg:col-span-4">
            <SpotlightPlantCard
              plant={spotlightPlant}
              onSelect={onOpenFeaturedPlant}
            />
          </div>
        )}
      </div>

      {/* Weather Tip + Care Streak & Badges (full-width balanced row) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className={loading ? 'lg:col-span-12' : 'lg:col-span-5'}>
          <WeatherCareCard profileCity={profile?.city || ''} />
        </div>

        {!loading && (
          <div className="lg:col-span-7">
            <CareStreakCard
              reminders={reminders}
              plantCount={gardenPlants.length}
              compact
            />
          </div>
        )}
      </div>

      {/* Upcoming Care + From Your Garden (full-width balanced row) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className={gardenPlants.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'}>
          {/* Upcoming Care */}
          <section className="garden-card rounded-[20px] p-5 sm:p-6 h-full">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-leaf">
                  Upcoming Care
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-normal text-forest">
                  Today&apos;s Care
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="shrink-0 min-h-[36px] inline-flex items-center gap-0.5 text-xs sm:text-sm font-medium text-forest bg-sage px-3.5 py-1.5 rounded-full hover:bg-sage-strong/60 transition"
              >
                View all
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 flex items-center gap-2 text-xs text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-[14px] p-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {loading ? (
              <p className="text-sm text-moss py-6 text-center">Loading your care list...</p>
            ) : urgentReminders.length === 0 ? (
              <div className="flex items-center gap-3.5 bg-sage/60 border border-sage-strong/70 rounded-[16px] p-4">
                <div className="w-10 h-10 rounded-full bg-white text-leaf flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-forest">All caught up!</p>
                  <p className="text-xs text-moss mt-0.5">
                    No plant tasks due right now. Add a reminder anytime.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {urgentReminders.map((r) => {
                  const isLate = r.reminder_date < today
                  const { label: cleanTask, repeatDays: rDays } = parseTaskRepeat(r.task)
                  return (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-[16px] border border-l-4 ${
                        isLate
                          ? 'bg-terracotta-soft/55 border-terracotta/20 border-l-terracotta'
                          : 'bg-gold-soft/75 border-gold/25 border-l-gold'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-bark truncate">
                          {r.plant_name} — {cleanTask}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-moss mt-0.5">
                          <span
                            className={`font-medium ${
                              isLate ? 'text-terracotta' : 'text-[#8a602d]'
                            }`}
                          >
                            {isLate ? 'Overdue' : 'Today'}
                          </span>
                          <span>· {r.reminder_date}</span>
                          {rDays > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-white text-forest border border-sage-strong px-2 py-0.5 rounded-full">
                              <Repeat className="w-2.5 h-2.5" />
                              {formatRepeatLabel(rDays)}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={markingId === r.id}
                        onClick={() => handleQuickDone(r)}
                        className="shrink-0 min-h-[38px] inline-flex items-center gap-1 bg-forest text-white text-xs font-medium px-3.5 py-1.5 rounded-full hover:bg-forest-dark transition disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* Your Garden Snapshot */}
        {gardenPlants.length > 0 && (
          <div className="lg:col-span-6">
            <section className="garden-card rounded-[20px] p-5 sm:p-6 h-full">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-leaf">
                    Collection
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-normal text-forest">
                    From Your Garden
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('garden')}
                  className="shrink-0 min-h-[36px] inline-flex items-center gap-0.5 text-xs sm:text-sm font-medium text-forest bg-sage px-3.5 py-1.5 rounded-full hover:bg-sage-strong/60 transition"
                >
                  Open garden
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {gardenPlants.slice(0, 3).map((plant) => (
                  <button
                    key={plant.id}
                    type="button"
                    onClick={() => onNavigate('garden')}
                    className="text-left flex sm:flex-col items-center sm:items-stretch gap-3 bg-linen/70 border border-border-soft rounded-[16px] overflow-hidden hover:border-sage-strong hover:bg-white transition"
                  >
                    <div className="w-20 h-20 sm:w-full sm:aspect-[4/3] shrink-0 overflow-hidden">
                      <GardenSnapshotImage src={plant.image_url} alt={plant.plant_name} />
                    </div>
                    <div className="pr-3 py-2 sm:p-3 min-w-0 flex-1">
                      <p className="font-display text-sm font-normal text-bark truncate">
                        {plant.plant_name}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-moss">
                        {plant.watering && (
                          <span className="inline-flex items-center gap-1 max-w-full truncate">
                            <Droplet className="w-3 h-3 text-leaf shrink-0" />
                            <span className="truncate">{plant.watering.split(';')[0]}</span>
                          </span>
                        )}
                        {plant.sunlight && (
                          <span className="hidden sm:inline-flex items-center gap-1 max-w-full truncate">
                            <Sun className="w-3 h-3 text-gold shrink-0" />
                            <span className="truncate">{plant.sunlight.split('(')[0].trim()}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Quick Access Feature Cards */}
      <section>
        <div className="flex items-end justify-between mb-3.5 px-0.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-leaf">
              Tools
            </p>
            <h3 className="font-display text-2xl font-normal text-forest">
              Quick Actions
            </h3>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {quickActions.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="garden-card garden-card-hover text-left rounded-[18px] p-4 flex flex-col gap-3 min-h-[112px]"
              >
                <div
                  className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${item.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-bark leading-tight">
                    {item.title}
                  </p>
                  <p className="text-xs text-moss mt-0.5 line-clamp-1">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Popular Indian Plants Gallery Strip */}
      <section>
        <div className="flex items-end justify-between gap-2 mb-3.5 px-0.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-leaf">
              Botanical Library
            </p>
            <h3 className="font-display text-2xl font-normal text-forest">
              Popular Indian Plants
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="shrink-0 min-h-[36px] inline-flex items-center gap-0.5 text-xs sm:text-sm font-medium text-forest bg-sage px-3.5 py-1.5 rounded-full hover:bg-sage-strong/60 transition"
          >
            See all 50
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 lg:grid-cols-6">
          {featuredPlants.map((plant) => (
            <FeaturedPlantCard
              key={plant.id}
              plant={plant}
              onSelect={onOpenFeaturedPlant}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
