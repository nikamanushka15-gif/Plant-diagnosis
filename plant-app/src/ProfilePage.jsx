import { useState, useEffect, useRef } from 'react'
import {
  User,
  Camera,
  MapPin,
  Sun,
  Sprout,
  Bell,
  LogOut,
  Loader2,
  Check,
  AlertCircle,
  Trash2,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { compressImageToBlob } from './imageUtils'

const AVATAR_BUCKET = 'avatars'
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp'])
const SPACE_OPTIONS = [
  { value: 'indoor', label: 'Indoor' },
  { value: 'balcony', label: 'Balcony' },
  { value: 'terrace', label: 'Terrace' },
]

function formatError(error, fallback) {
  if (!error) return fallback
  const parts = [error.code ? `[${error.code}]` : null, error.message || fallback].filter(Boolean)
  return parts.join(' — ')
}

export default function ProfilePage({
  user,
  profile,
  avatarUrl,
  gardenRefreshKey,
  remindersRefreshKey,
  onProfileUpdated,
  onLogout,
  onNavigate,
}) {
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [city, setCity] = useState(profile?.city || '')
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferred_language === 'mr' ? 'mr' : 'en'
  )
  const [spaceType, setSpaceType] = useState(profile?.space_type || 'balcony')
  const [sunlightHours, setSunlightHours] = useState(
    profile?.sunlight_hours !== null && profile?.sunlight_hours !== undefined
      ? String(profile.sunlight_hours)
      : ''
  )
  const [avatarPath, setAvatarPath] = useState(profile?.avatar_path || null)
  const [displayAvatarUrl, setDisplayAvatarUrl] = useState(avatarUrl || '')

  const [plantCount, setPlantCount] = useState(null)
  const [pendingCount, setPendingCount] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fileInputRef = useRef(null)

  useEffect(() => {
    let active = true

    const loadCounts = async () => {
      const [gardenRes, remRes] = await Promise.all([
        supabase
          .from('my_garden')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id),
        supabase
          .from('reminders')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('completed', false),
      ])

      if (!active) return
      if (!gardenRes.error) setPlantCount(gardenRes.count ?? 0)
      if (!remRes.error) setPendingCount(remRes.count ?? 0)
    }

    loadCounts()
    return () => {
      active = false
    }
  }, [user.id, gardenRefreshKey, remindersRefreshKey])

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!ALLOWED_MIME.has(file.type)) {
      setErrorMsg('Please choose a JPG, PNG, or WebP image.')
      return
    }

    setUploadingPhoto(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const { blob, mimeType, ext } = await compressImageToBlob(file, {
        maxDim: 512,
        quality: 0.8,
      })

      if (blob.size > 2 * 1024 * 1024) {
        throw new Error('Photo is too large (max 2 MB).')
      }

      const newPath = `${user.id}/avatar-${Date.now()}.${ext}`
      const { error: uploadErr } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(newPath, blob, { contentType: mimeType, upsert: false })

      if (uploadErr) {
        throw new Error(formatError(uploadErr, 'Could not upload profile photo.'))
      }

      // Save avatar_path immediately in profiles table
      const { data: savedRow, error: upsertErr } = await supabase
        .from('profiles')
        .upsert(
          {
            user_id: user.id,
            full_name: fullName.trim(),
            city: city.trim(),
            preferred_language: preferredLanguage,
            space_type: spaceType,
            sunlight_hours:
              sunlightHours === '' ? null : Number(sunlightHours),
            avatar_path: newPath,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single()

      if (upsertErr) {
        await supabase.storage.from(AVATAR_BUCKET).remove([newPath])
        throw new Error(formatError(upsertErr, 'Could not save photo to profile.'))
      }

      // Clean up old avatar file if replaced
      if (avatarPath && avatarPath !== newPath) {
        await supabase.storage.from(AVATAR_BUCKET).remove([avatarPath])
      }

      const { data: signedData } = await supabase.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(newPath, 3600)

      const newSignedUrl = signedData?.signedUrl || ''
      setAvatarPath(newPath)
      setDisplayAvatarUrl(newSignedUrl)
      setSuccessMsg('Profile photo updated!')
      onProfileUpdated?.(savedRow, newSignedUrl)
    } catch (err) {
      console.error('Avatar upload error:', err)
      setErrorMsg(err?.message || 'Could not update profile photo.')
    }

    setUploadingPhoto(false)
  }

  const handleRemoveAvatar = async () => {
    if (!avatarPath) return
    if (!window.confirm('Remove your profile photo?')) return
    setUploadingPhoto(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      const { data: savedRow, error: updateErr } = await supabase
        .from('profiles')
        .update({ avatar_path: null, updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .select()
        .single()

      if (updateErr) {
        throw new Error(formatError(updateErr, 'Could not remove photo.'))
      }

      await supabase.storage.from(AVATAR_BUCKET).remove([avatarPath])
      setAvatarPath(null)
      setDisplayAvatarUrl('')
      setSuccessMsg('Profile photo removed.')
      onProfileUpdated?.(savedRow, '')
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Could not remove photo.')
    }
    setUploadingPhoto(false)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    let parsedHours = null
    if (sunlightHours !== '') {
      parsedHours = Number(sunlightHours)
      if (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 14) {
        setErrorMsg('Sunlight hours must be between 0 and 14.')
        return
      }
    }

    setSaving(true)

    const payload = {
      user_id: user.id,
      full_name: fullName.trim(),
      city: city.trim(),
      preferred_language: preferredLanguage,
      space_type: spaceType,
      sunlight_hours: parsedHours,
      avatar_path: avatarPath,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single()

    if (error) {
      console.error('Profile save error:', error)
      setErrorMsg(formatError(error, 'Could not save profile.'))
    } else {
      setSuccessMsg('Profile saved!')
      onProfileUpdated?.(data, displayAvatarUrl)
    }

    setSaving(false)
  }

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Avatar & Identity Card */}
      <section className="garden-card rounded-[20px] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
          <div className="relative shrink-0">
            {displayAvatarUrl ? (
              <img
                src={displayAvatarUrl}
                alt={fullName || 'Profile'}
                className="w-24 h-24 rounded-full object-cover border-4 border-sage shadow-sm"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-sage text-forest border-4 border-white shadow-sm flex items-center justify-center">
                <User className="w-10 h-10" />
              </div>
            )}
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile photo"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-forest text-white border-2 border-white flex items-center justify-center shadow hover:bg-forest-dark transition disabled:opacity-50"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest truncate">
              {fullName.trim() || 'Your Profile'}
            </h2>
            <p className="text-sm text-moss truncate">{user.email}</p>
            {city.trim() && (
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold bg-sage text-forest px-2.5 py-1 rounded-full">
                <MapPin className="w-3.5 h-3.5" />
                {city.trim()}
              </span>
            )}
            {avatarPath && (
              <div className="mt-2.5">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove photo
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Live Counts */}
        <div className="grid grid-cols-2 gap-3 mt-5 pt-5 border-t border-border-soft">
          <button
            type="button"
            onClick={() => onNavigate?.('garden')}
            className="text-left bg-sage/60 border border-sage-strong rounded-2xl p-3.5 hover:bg-sage transition flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-white text-forest flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-forest leading-none">
                {plantCount === null ? '—' : plantCount}
              </p>
              <p className="text-xs text-moss mt-1">Plants Saved</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('reminders')}
            className="text-left bg-amber-soft/70 border border-amber-warm/25 rounded-2xl p-3.5 hover:bg-amber-soft transition flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-white text-amber-warm flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-xl text-[#7d5526] leading-none">
                {pendingCount === null ? '—' : pendingCount}
              </p>
              <p className="text-xs text-moss mt-1">Pending Care</p>
            </div>
          </button>
        </div>
      </section>

      {/* Edit Profile Form */}
      <form onSubmit={handleSaveProfile} className="garden-card rounded-[20px] p-5 sm:p-7 space-y-4">
        <h3 className="font-display text-xl font-normal text-forest">
          Garden Preferences
        </h3>

        <div>
          <label className="block text-xs font-semibold text-moss mb-1" htmlFor="prof-name">
            Full Name
          </label>
          <input
            id="prof-name"
            type="text"
            placeholder="e.g. Aarav Patil"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 bg-linen/60 border border-border-soft rounded-xl text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-moss mb-1" htmlFor="prof-city">
            City
          </label>
          <input
            id="prof-city"
            type="text"
            placeholder="e.g. Pune, Mumbai, Nashik"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 bg-linen/60 border border-border-soft rounded-xl text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
          />
          <p className="text-[11px] text-moss mt-1">
            Used for weather care tips when browser location is denied.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-moss mb-1.5">
            Preferred Language (Chatbot default)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'en', label: 'English' },
              { value: 'mr', label: 'Marathi (मराठी)' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPreferredLanguage(opt.value)}
                className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                  preferredLanguage === opt.value
                    ? 'bg-forest text-white border-forest shadow-sm'
                    : 'bg-linen/60 text-bark border-border-soft hover:bg-sage/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-moss mb-1.5">Space Type</p>
          <div className="grid grid-cols-3 gap-2">
            {SPACE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSpaceType(opt.value)}
                className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                  spaceType === opt.value
                    ? 'bg-forest text-white border-forest shadow-sm'
                    : 'bg-linen/60 text-bark border-border-soft hover:bg-sage/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-moss mb-1" htmlFor="prof-sun">
            Sunlight Hours (per day)
          </label>
          <div className="relative">
            <Sun className="w-4 h-4 text-amber-warm absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="prof-sun"
              type="number"
              min="0"
              max="14"
              step="0.5"
              placeholder="e.g. 4"
              value={sunlightHours}
              onChange={(e) => setSunlightHours(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-linen/60 border border-border-soft rounded-xl text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-2xl p-3 text-sm break-words">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 bg-sage border border-sage-strong text-forest rounded-2xl p-3 text-sm font-semibold">
            <Check className="w-4 h-4 text-leaf shrink-0" />
            <p>{successMsg}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 bg-forest text-white font-semibold py-2.5 rounded-2xl hover:bg-forest-dark disabled:opacity-60 transition shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save Profile'
          )}
        </button>
      </form>

      {/* Logout Card */}
      <div className="garden-card rounded-[20px] p-5">
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 text-sm font-semibold text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-2xl hover:bg-terracotta hover:text-white transition"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )
}
