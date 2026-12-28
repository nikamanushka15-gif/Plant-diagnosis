import {
  Search,
  Sparkles,
  MessageSquareText,
  MapPin,
  ShoppingBag,
  MessageCircle,
  User,
  ChevronRight,
  LogOut,
  CalendarDays,
} from 'lucide-react'
import InstallAppButton from './InstallAppButton'

const MENU_ITEMS = [
  {
    id: 'search',
    title: 'Search Plants',
    subtitle: '50 Indian plants, Marathi, photo & voice search',
    icon: Search,
    iconBg: 'bg-sage text-forest',
  },
  {
    id: 'quiz',
    title: 'Plant Quiz',
    subtitle: 'Find which plants suit your home',
    icon: Sparkles,
    iconBg: 'bg-gold-soft text-[#8a602d]',
  },
  {
    id: 'season',
    title: 'Season Guide',
    subtitle: 'What to plant this month in your city',
    icon: CalendarDays,
    iconBg: 'bg-sage text-leaf',
  },
  {
    id: 'chat',
    title: 'Plant Chat',
    subtitle: 'Ask plant questions in Marathi or English',
    icon: MessageSquareText,
    iconBg: 'bg-sage text-forest',
  },
  {
    id: 'nurseries',
    title: 'Nearby Nurseries',
    subtitle: 'Interactive map & directions within 15 km',
    icon: MapPin,
    iconBg: 'bg-gold-soft text-[#8a602d]',
  },
  {
    id: 'shop',
    title: 'Garden Shop',
    subtitle: 'Plants, soil, pots & tools on Nurserylive',
    icon: ShoppingBag,
    iconBg: 'bg-sage text-leaf',
  },
  {
    id: 'help',
    title: 'WhatsApp Help',
    subtitle: 'Free advice from a plant specialist',
    icon: MessageCircle,
    iconBg: 'bg-[#e3f4ea] text-[#1f6f45]',
  },
  {
    id: 'profile',
    title: 'My Profile',
    subtitle: 'Name, photo, city, language & sunlight',
    icon: User,
    iconBg: 'bg-sage text-forest',
  },
]

export default function MoreMenu({ profile, avatarUrl, onNavigate, onLogout }) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-leaf mb-1">
            Discover &amp; Manage
          </p>
          <h2 className="font-display text-3xl font-normal text-forest leading-tight">
            More &amp; Settings
          </h2>
        </div>
      </div>

      {/* Compact Profile Shortcut Card */}
      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className="garden-card garden-card-hover w-full text-left rounded-[20px] p-5 flex items-center gap-4"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={profile?.full_name || 'Profile'}
            className="w-14 h-14 rounded-full object-cover border-2 border-sage-strong shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-full bg-forest text-sage-strong flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-normal text-forest truncate">
            {profile?.full_name?.trim() || 'More & Settings'}
          </p>
          <p className="text-sm text-moss truncate mt-0.5">
            {profile?.city?.trim()
              ? `${profile.city.trim()} · Edit profile & preferences`
              : 'Set your name, city, language & sunlight'}
          </p>
        </div>
        <div className="w-9 h-9 rounded-full bg-linen flex items-center justify-center text-forest shrink-0">
          <ChevronRight className="w-4 h-4" />
        </div>
      </button>

      {/* Installable PWA Prompt */}
      <InstallAppButton />

      {/* Feature Discovery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="garden-card garden-card-hover w-full text-left rounded-[20px] p-5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div
                  className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${item.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <ChevronRight className="w-4 h-4 text-moss mt-1" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-lg font-normal text-bark leading-snug">
                  {item.title}
                </p>
                <p className="text-xs text-moss mt-1 leading-relaxed">
                  {item.subtitle}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {/* Logout */}
      <div className="garden-card rounded-[20px] p-4 max-w-sm">
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-forest rounded-[16px] hover:bg-forest-dark transition"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )
}
