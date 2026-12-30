import { useState, useEffect } from 'react'
import {
  Home,
  Camera,
  Sprout,
  Bell,
  LayoutGrid,
  LogOut,
  Loader2,
  ArrowLeft,
  User,
  Menu,
  X,
} from 'lucide-react'
import { client } from './supabaseClient'
import Login from './Login'
import ResetPassword from './ResetPassword'
import HomeDashboard from './HomeDashboard'
import PlantScan from './PlantScan'
import Reminders from './Reminders'
import PlantSearch from './PlantSearch'
import PlantQuiz from './PlantQuiz'
import SeasonGuide from './SeasonGuide'
import PlantChatbot from './PlantChatbot'
import ProfilePage from './ProfilePage'
import MyGarden from './MyGarden'
import OnlineShop from './OnlineShop'
import NearbyNursery from './NearbyNursery'
import MoreMenu from './MoreMenu'
import WhatsAppConsult, { FloatingWhatsAppButton } from './WhatsAppConsult'

const NAV_TABS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'scan', label: 'Scan', icon: Camera },
  { id: 'garden', label: 'Garden', icon: Sprout },
  { id: 'reminders', label: 'Care', icon: Bell },
  { id: 'more', label: 'More', icon: LayoutGrid },
]

const MORE_SUB_TABS = new Set([
  'search',
  'quiz',
  'season',
  'chat',
  'nurseries',
  'shop',
  'help',
  'profile',
])

function readInitialRecoveryState() {
  if (typeof window === 'undefined') {
    return { isRecovery: false, resetToken: '', errorMessage: '', shouldCleanUrl: false }
  }
  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const hashParams = new URLSearchParams(hash)
  const searchParams = new URLSearchParams(window.location.search)

  const errCode = hashParams.get('error') || searchParams.get('error')
  const errDesc =
    hashParams.get('error_description') || searchParams.get('error_description')

  if (errCode || errDesc) {
    const cleanDesc = errDesc
      ? errDesc.replace(/\+/g, ' ')
      : 'This password reset link is invalid or has expired.'
    return {
      isRecovery: false,
      resetToken: '',
      errorMessage: `${cleanDesc} Please request a new reset link.`,
      shouldCleanUrl: true,
    }
  }

  const resetToken = searchParams.get('token') || hashParams.get('token') || ''
  const isRecovery = Boolean(resetToken) || hashParams.get('type') === 'recovery'
  return { isRecovery, resetToken, errorMessage: '', shouldCleanUrl: false }
}

function App() {
  const [initialRecovery] = useState(readInitialRecoveryState)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(
    initialRecovery.isRecovery
  )
  const [resetToken, setResetToken] = useState(initialRecovery.resetToken)
  const [recoveryError, setRecoveryError] = useState(
    initialRecovery.errorMessage
  )
  const [activeTab, setActiveTab] = useState('home')
  const [gardenRefreshKey, setGardenRefreshKey] = useState(0)
  const [remindersRefreshKey, setRemindersRefreshKey] = useState(0)
  const [featuredPlant, setFeaturedPlant] = useState(null)
  const [lastScan, setLastScan] = useState(null)
  const [authError, setAuthError] = useState('')
  const [profile, setProfile] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  useEffect(() => {
    let active = true

    client.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (!active) return
        if (error) {
          console.error(error)
          setAuthError('Could not check your login session.')
        }
        setUser(session?.user ?? null)
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        console.error(err)
        setAuthError('Could not connect to Neon Auth. Please check your internet and .env file.')
        setLoading(false)
      })

    if (initialRecovery.shouldCleanUrl) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
        setRecoveryError('')
      }
      setUser(session?.user ?? null)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [initialRecovery.shouldCleanUrl])

  // Load user's profile & private avatar signed URL (fails silently if table not created yet)
  useEffect(() => {
    if (!user?.id) {
      return
    }
    let active = true

    const loadProfile = async () => {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!active || error || !data) return
      setProfile(data)
      // Neon Data API does not include file storage; avatarUrl stays empty
      // until an external image storage provider is connected.
      setAvatarUrl('')
    }

    loadProfile()
    return () => {
      active = false
    }
  }, [user?.id])

  // Allow Escape key to close the mobile drawer first, or return from sub-pages inside More
  useEffect(() => {
    if (!mobileDrawerOpen && !MORE_SUB_TABS.has(activeTab)) return
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (mobileDrawerOpen) {
        e.preventDefault()
        setMobileDrawerOpen(false)
        return
      }
      if (MORE_SUB_TABS.has(activeTab)) {
        e.preventDefault()
        setFeaturedPlant(null)
        setActiveTab('more')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [activeTab, mobileDrawerOpen])

  const handleProfileUpdated = (updatedRow, updatedAvatarUrl) => {
    setProfile(updatedRow)
    if (updatedAvatarUrl !== undefined) {
      setAvatarUrl(updatedAvatarUrl)
    }
  }

  const handleLogout = async () => {
    setMobileDrawerOpen(false)
    setAuthError('')
    const { error } = await client.auth.signOut()
    if (error) {
      console.error(error)
      setAuthError('Could not log out. Please try again.')
    } else {
      setProfile(null)
      setAvatarUrl('')
    }
  }

  const handleNavigate = (tabId) => {
    setMobileDrawerOpen(false)
    if (tabId !== 'search') setFeaturedPlant(null)
    setActiveTab(tabId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenFeaturedPlant = (plant) => {
    setFeaturedPlant(plant)
    setActiveTab('search')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePlantAdded = () => {
    setGardenRefreshKey((k) => k + 1)
  }

  const handleRemindersChanged = () => {
    setRemindersRefreshKey((k) => k + 1)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-linen flex flex-col items-center justify-center gap-3 text-forest px-4">
        <div className="w-14 h-14 rounded-2xl bg-forest text-white flex items-center justify-center shadow-sm">
          <Sprout className="w-8 h-8" />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-moss">
          <Loader2 className="w-4 h-4 animate-spin text-leaf" />
          <span>Loading My Garden...</span>
        </div>
      </div>
    )
  }

  if (isPasswordRecovery) {
    return (
      <ResetPassword
        resetToken={resetToken}
        onDone={() => {
          setIsPasswordRecovery(false)
          setResetToken('')
          setRecoveryError('')
        }}
        onCancel={() => {
          setIsPasswordRecovery(false)
          setResetToken('')
          setRecoveryError('')
          setUser(null)
          setProfile(null)
          setAvatarUrl('')
        }}
      />
    )
  }

  if (!user) {
    return (
      <Login
        onLogin={setUser}
        initialError={recoveryError}
        onClearInitialError={() => setRecoveryError('')}
      />
    )
  }

  const isInsideMore = MORE_SUB_TABS.has(activeTab)
  const isWideView =
    activeTab === 'home' ||
    activeTab === 'garden' ||
    activeTab === 'nurseries' ||
    activeTab === 'quiz' ||
    activeTab === 'season' ||
    activeTab === 'more'
  const containerWidth = isWideView ? 'max-w-6xl' : 'max-w-3xl'

  const renderSidebarContent = ({ onClose, closeLabel, closeSizeClass = 'w-9 h-9' }) => (
    <>
      {/* Brand Wordmark + Close (×) Button */}
      <div className="flex items-start justify-between gap-2 px-1 mb-8">
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="flex items-center gap-3 min-w-0 text-left group"
        >
          <div className="w-11 h-11 rounded-[16px] bg-white/12 border border-gold/40 text-white flex items-center justify-center shrink-0 group-hover:bg-white/18 transition">
            <Sprout className="w-6 h-6 text-sage-strong" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-normal leading-none tracking-tight text-white">
              My Garden
            </h1>
            <p className="text-[11px] text-sage-strong/85 mt-1 tracking-wide uppercase">
              Botanical Companion
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          title={closeLabel}
          className={`${closeSizeClass} shrink-0 rounded-full bg-white/12 hover:bg-white/22 text-white border border-white/15 flex items-center justify-center transition`}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Subtle Earth Gold Divider */}
      <div className="h-px bg-gold/25 mx-2 mb-5" />

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon
          const isActive =
            activeTab === tab.id || (tab.id === 'more' && isInsideMore)
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`w-full min-h-[46px] flex items-center gap-3 px-4 rounded-[16px] text-sm font-medium transition ${
                isActive
                  ? 'bg-linen text-forest shadow-sm'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-forest' : 'text-sage-strong'
                }`}
              />
              <span>{tab.label}</span>
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-gold" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Profile & Logout Footer */}
      <div className="pt-4 mt-4 border-t border-white/10 space-y-2">
        <button
          type="button"
          onClick={() => handleNavigate('profile')}
          className="w-full flex items-center gap-3 p-2.5 rounded-[16px] bg-white/8 hover:bg-white/14 transition text-left"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={profile?.full_name || 'Profile'}
              className="w-9 h-9 rounded-full object-cover border border-gold/50 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-white/15 text-sage-strong flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">
              {profile?.full_name?.trim() || 'My Profile'}
            </p>
            <p className="text-[11px] text-white/65 truncate">
              {profile?.full_name?.trim() ? 'View profile' : 'Add your name'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[40px] flex items-center justify-center gap-2 rounded-[14px] text-xs font-medium text-white/85 bg-white/8 hover:bg-white/16 border border-white/10 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-linen flex flex-col md:flex-row">
      {/* Desktop Reopen Hamburger Button (shown in top-left when sidebar is collapsed) */}
      {!desktopSidebarOpen && (
        <button
          type="button"
          onClick={() => setDesktopSidebarOpen(true)}
          aria-label="Open sidebar"
          title="Open sidebar"
          className="hidden md:flex fixed top-4 left-4 z-40 w-11 h-11 rounded-[14px] bg-forest text-white border border-gold/35 shadow-[0_6px_18px_rgba(24,63,50,0.22)] items-center justify-center hover:bg-forest-dark transition"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}

      {/* Desktop Collapsible Deep Forest Sidebar Navigation */}
      <div
        aria-hidden={!desktopSidebarOpen}
        className={`hidden md:block shrink-0 sticky top-0 self-start h-screen z-40 overflow-hidden transition-[width,opacity,visibility] duration-300 ease-in-out ${
          desktopSidebarOpen
            ? 'w-64 lg:w-[268px] opacity-100 visible'
            : 'w-0 opacity-0 invisible pointer-events-none'
        }`}
      >
        <aside
          aria-label="Primary navigation"
          className="flex flex-col w-64 lg:w-[268px] h-screen bg-forest text-white px-4 py-6 border-r border-forest-dark"
        >
          {renderSidebarContent({
            onClose: () => setDesktopSidebarOpen(false),
            closeLabel: 'Close sidebar',
            closeSizeClass: 'w-9 h-9',
          })}
        </aside>
      </div>

      {/* Mobile Slide-In Drawer Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMobileDrawerOpen(false)}
        className={`md:hidden fixed inset-0 z-[60] bg-bark/45 backdrop-blur-[1px] transition-opacity duration-300 ${
          mobileDrawerOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Mobile Slide-In Navigation Drawer */}
      <aside
        role="dialog"
        aria-modal={mobileDrawerOpen ? 'true' : undefined}
        aria-hidden={!mobileDrawerOpen}
        aria-label="Mobile navigation menu"
        className={`md:hidden fixed top-0 left-0 bottom-0 z-[70] w-72 max-w-[82vw] bg-forest text-white flex flex-col px-4 py-6 border-r border-forest-dark shadow-2xl transform transition-[transform,visibility] duration-300 ease-in-out ${
          mobileDrawerOpen
            ? 'translate-x-0 visible pointer-events-auto'
            : '-translate-x-full invisible pointer-events-none'
        }`}
      >
        {renderSidebarContent({
          onClose: () => setMobileDrawerOpen(false),
          closeLabel: 'Close menu',
          closeSizeClass: 'w-10 h-10',
        })}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Sticky Header */}
        <header className="md:hidden sticky top-0 z-50 bg-linen/95 backdrop-blur-md border-b border-border-soft pt-safe">
          <div className="px-4 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen((open) => !open)}
                aria-label={mobileDrawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileDrawerOpen}
                title="Menu"
                className="shrink-0 w-9 h-9 rounded-[12px] bg-forest text-white flex items-center justify-center hover:bg-forest-dark transition"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                className="flex items-center gap-2 min-w-0 text-left"
              >
                <div className="w-9 h-9 rounded-[12px] bg-forest text-white flex items-center justify-center shrink-0">
                  <Sprout className="w-5 h-5 text-sage-strong" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-lg font-normal text-forest leading-tight truncate">
                    My Garden
                  </h1>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                aria-label="Open profile"
                title="Profile"
                className="w-9 h-9 rounded-full bg-sage text-forest border border-sage-strong flex items-center justify-center overflow-hidden"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile?.full_name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="shrink-0 w-9 h-9 inline-flex items-center justify-center text-white bg-forest rounded-full hover:bg-forest-dark transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main
          className={`flex-1 w-full ${containerWidth} mx-auto px-4 sm:px-6 lg:px-8 ${
            !desktopSidebarOpen ? 'md:pl-20' : ''
          } py-5 sm:py-7 pb-40 md:pb-28 transition-[padding] duration-300 ease-in-out`}
        >
          {authError && (
            <p className="mb-4 text-sm text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-[16px] p-3">
              {authError}
            </p>
          )}

          {/* Back to More pill + visible Close (×) button for every secondary page inside More */}
          {isInsideMore && (
            <div className="mb-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleNavigate('more')}
                className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-forest bg-white border border-border-soft px-4 py-1.5 rounded-full shadow-[0_2px_8px_rgba(24,63,50,0.04)] hover:bg-sage/60 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to More
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('more')}
                aria-label="Close panel and return to More"
                title="Close"
                className="shrink-0 w-10 h-10 rounded-full bg-white text-forest border border-border-soft shadow-[0_2px_8px_rgba(24,63,50,0.05)] flex items-center justify-center hover:bg-forest hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {activeTab === 'home' && (
            <HomeDashboard
              user={user}
              profile={profile}
              gardenRefreshKey={gardenRefreshKey}
              remindersRefreshKey={remindersRefreshKey}
              onNavigate={handleNavigate}
              onOpenFeaturedPlant={handleOpenFeaturedPlant}
              onRemindersChanged={handleRemindersChanged}
            />
          )}

          {activeTab === 'scan' && (
            <div className="space-y-5">
              <PlantScan
                user={user}
                gardenRefreshKey={gardenRefreshKey}
                onGoToGarden={() => handleNavigate('garden')}
                onScanComplete={setLastScan}
              />
              <WhatsAppConsult lastScan={lastScan} />
            </div>
          )}

          {activeTab === 'garden' && (
            <MyGarden
              user={user}
              refreshKey={gardenRefreshKey}
              onGoToSearch={() => handleNavigate('search')}
            />
          )}

          {activeTab === 'reminders' && (
            <Reminders
              user={user}
              refreshKey={remindersRefreshKey}
              onRemindersChanged={handleRemindersChanged}
            />
          )}

          {activeTab === 'more' && (
            <MoreMenu
              profile={profile}
              avatarUrl={avatarUrl}
              onNavigate={handleNavigate}
              onLogout={handleLogout}
            />
          )}

          {activeTab === 'search' && (
            <PlantSearch
              key={featuredPlant?.id || 'search'}
              user={user}
              onPlantAdded={handlePlantAdded}
              onRemindersChanged={handleRemindersChanged}
              onGoToReminders={() => handleNavigate('reminders')}
              onGoToQuiz={() => handleNavigate('quiz')}
              initialLocalPlant={featuredPlant}
              onClearInitialPlant={() => setFeaturedPlant(null)}
            />
          )}

          {activeTab === 'quiz' && (
            <PlantQuiz onSelectPlant={handleOpenFeaturedPlant} />
          )}

          {activeTab === 'season' && (
            <SeasonGuide
              profileCity={profile?.city || ''}
              onSelectPlant={handleOpenFeaturedPlant}
            />
          )}

          {activeTab === 'chat' && (
            <PlantChatbot
              key={profile?.preferred_language || 'auto'}
              user={user}
              preferredLanguage={profile?.preferred_language}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePage
              key={profile?.updated_at || 'new'}
              user={user}
              profile={profile}
              avatarUrl={avatarUrl}
              gardenRefreshKey={gardenRefreshKey}
              remindersRefreshKey={remindersRefreshKey}
              onProfileUpdated={handleProfileUpdated}
              onLogout={handleLogout}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'nurseries' && <NearbyNursery />}

          {activeTab === 'shop' && <OnlineShop />}

          {activeTab === 'help' && <WhatsAppConsult lastScan={lastScan} />}
        </main>
      </div>

      {/* Floating WhatsApp Button (icon-only on mobile; hidden on Help tab) */}
      {activeTab !== 'help' && <FloatingWhatsAppButton lastScan={lastScan} />}

      {/* Mobile Compact Sticky Bottom Bar (Home, Scan, Garden, Care, More) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/96 backdrop-blur-md border-t border-border-soft shadow-[0_-4px_20px_rgba(24,63,50,0.06)] pb-safe"
      >
        <div className="grid grid-cols-5 px-2 pt-1.5 gap-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon
            const isActive =
              activeTab === tab.id || (tab.id === 'more' && isInsideMore)
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded-[16px] transition ${
                  isActive
                    ? 'text-white bg-forest font-medium shadow-sm'
                    : 'text-moss hover:text-forest'
                }`}
              >
                <Icon className={`w-[19px] h-[19px] ${isActive ? 'stroke-[2.2]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-tight">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default App
