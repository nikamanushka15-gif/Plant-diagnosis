import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Camera,
  ImagePlus,
  Calendar,
  Trash2,
  Loader2,
  AlertCircle,
  Sprout,
  RotateCcw,
  ScanLine,
  X,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { getLocalDateString } from './useNotifications'
import { compressImageToBlob, formatBytes } from './imageUtils'
import { HEALTH_STATUS_OPTIONS, getHealthStatusMeta } from './healthStatus'

const BUCKET = 'plant-diary'
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_NOTE_LENGTH = 500
const SIGNED_URL_TTL = 3600 // 1 hour

function formatSupabaseError(error, fallback) {
  if (!error) return fallback
  const parts = [error.code ? `[${error.code}]` : null, error.message || fallback].filter(Boolean)
  return parts.join(' — ')
}

function DiaryPhoto({ signedUrl, alt }) {
  const [failed, setFailed] = useState(false)

  if (!signedUrl || failed) {
    return (
      <div className="w-full h-44 bg-sage/60 rounded-2xl flex flex-col items-center justify-center text-forest/60 gap-1">
        <Sprout className="w-7 h-7" />
        <span className="text-xs">Photo unavailable</span>
      </div>
    )
  }

  return (
    <img
      src={signedUrl}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-full max-h-72 object-cover rounded-2xl border border-border-soft"
    />
  )
}

export default function PlantDiary({ user, plant, onBack, onStatusChanged }) {
  const [entries, setEntries] = useState([])
  const [signedUrls, setSignedUrls] = useState({})
  const [filterType, setFilterType] = useState('all') // 'all' | 'scan' | 'note'
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [updatingStatusId, setUpdatingStatusId] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [entryDate, setEntryDate] = useState(() => getLocalDateString())
  const [note, setNote] = useState('')
  const [noteStatus, setNoteStatus] = useState('') // '' | 'sick' | 'recovering' | 'healthy'
  const [preparedPhoto, setPreparedPhoto] = useState(null)
  const [compressing, setCompressing] = useState(false)

  const cameraInputRef = useRef(null)
  const galleryInputRef = useRef(null)

  useEffect(() => {
    return () => {
      if (preparedPhoto?.previewUrl) {
        URL.revokeObjectURL(preparedPhoto.previewUrl)
      }
    }
  }, [preparedPhoto])

  // Allow closing the Plant Diary panel with Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault()
        onBack?.()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onBack])

  useEffect(() => {
    let active = true

    const loadDiary = async () => {
      const { data, error } = await supabase
        .from('plant_diary')
        .select('*')
        .eq('user_id', user.id)
        .eq('garden_plant_id', plant.id)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        console.error('plant_diary fetch error:', error)
        setErrorMsg(formatSupabaseError(error, 'Could not load health timeline.'))
        setLoading(false)
        return
      }

      const rows = data || []
      setEntries(rows)
      setErrorMsg('')

      const paths = rows.map((r) => r.photo_path).filter(Boolean)
      if (paths.length > 0) {
        const { data: urlData, error: urlErr } = await supabase.storage
          .from(BUCKET)
          .createSignedUrls(paths, SIGNED_URL_TTL)

        if (!active) return
        if (urlErr) {
          console.error('plant-diary signed url error:', urlErr)
        } else if (Array.isArray(urlData)) {
          const map = {}
          for (const item of urlData) {
            if (item?.path && item?.signedUrl) {
              map[item.path] = item.signedUrl
            }
          }
          setSignedUrls(map)
        }
      } else {
        setSignedUrls({})
      }

      setLoading(false)
    }

    loadDiary()
    return () => {
      active = false
    }
  }, [user.id, plant.id, reloadKey])

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!ALLOWED_MIME.has(file.type)) {
      setErrorMsg('Please choose a JPG, PNG, or WebP image.')
      return
    }

    setErrorMsg('')
    setSuccessMsg('')
    setCompressing(true)

    try {
      const { blob, mimeType, ext } = await compressImageToBlob(file, {
        maxDim: 1080,
        quality: 0.78,
      })

      if (blob.size > 5 * 1024 * 1024) {
        throw new Error('Compressed photo is still over 5 MB. Please choose a smaller image.')
      }

      const previewUrl = URL.createObjectURL(blob)
      setPreparedPhoto({
        blob,
        mimeType,
        ext,
        size: blob.size,
        originalSize: file.size,
        previewUrl,
      })
    } catch (err) {
      console.error(err)
      setErrorMsg(err?.message || 'Could not prepare photo.')
    }

    setCompressing(false)
  }

  const clearPhoto = () => {
    setPreparedPhoto(null)
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (galleryInputRef.current) galleryInputRef.current.value = ''
  }

  const handleSaveEntry = async (e) => {
    e.preventDefault()
    const trimmedNote = note.trim()

    if (!preparedPhoto && !trimmedNote && !noteStatus) {
      setErrorMsg('Please add a photo, a short note, or pick a health status.')
      return
    }
    if (!entryDate) {
      setErrorMsg('Please pick a date.')
      return
    }

    setSaving(true)
    setErrorMsg('')
    setSuccessMsg('')

    let uploadedPath = null

    try {
      if (preparedPhoto) {
        const rand = Math.random().toString(36).slice(2, 8)
        uploadedPath = `${user.id}/${plant.id}/${Date.now()}-${rand}.${preparedPhoto.ext}`

        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(uploadedPath, preparedPhoto.blob, {
            contentType: preparedPhoto.mimeType,
            upsert: false,
          })

        if (uploadError) {
          throw new Error(formatSupabaseError(uploadError, 'Photo upload failed.'))
        }
      }

      const { error: insertError } = await supabase.from('plant_diary').insert({
        user_id: user.id,
        garden_plant_id: plant.id,
        entry_date: entryDate,
        note: trimmedNote,
        photo_path: uploadedPath,
        entry_type: 'note',
        health_status: noteStatus || null,
      })

      if (insertError) {
        if (uploadedPath) {
          await supabase.storage.from(BUCKET).remove([uploadedPath])
        }
        throw new Error(formatSupabaseError(insertError, 'Could not save diary entry.'))
      }

      setNote('')
      setNoteStatus('')
      setEntryDate(getLocalDateString())
      clearPhoto()
      setSuccessMsg('Diary entry saved!')
      setReloadKey((k) => k + 1)
      onStatusChanged?.()
    } catch (err) {
      console.error('Save diary error:', err)
      setErrorMsg(err?.message || 'Could not save diary entry.')
    }

    setSaving(false)
  }

  const handleUpdateStatus = async (entryId, nextStatus) => {
    setUpdatingStatusId(entryId)
    setErrorMsg('')
    const { error } = await supabase
      .from('plant_diary')
      .update({ health_status: nextStatus })
      .eq('id', entryId)

    if (error) {
      console.error('Update status error:', error)
      setErrorMsg(formatSupabaseError(error, 'Could not update status.'))
    } else {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === entryId ? { ...item, health_status: nextStatus } : item
        )
      )
      onStatusChanged?.()
    }
    setUpdatingStatusId(null)
  }

  const handleDeleteEntry = async (entry) => {
    if (!window.confirm('Delete this timeline entry?')) return
    setDeletingId(entry.id)
    setErrorMsg('')
    setSuccessMsg('')

    const { error: delError } = await supabase
      .from('plant_diary')
      .delete()
      .eq('id', entry.id)

    if (delError) {
      console.error(delError)
      setErrorMsg(formatSupabaseError(delError, 'Could not delete entry.'))
      setDeletingId(null)
      return
    }

    if (entry.photo_path) {
      await supabase.storage.from(BUCKET).remove([entry.photo_path])
    }

    setDeletingId(null)
    setReloadKey((k) => k + 1)
    onStatusChanged?.()
  }

  const latestStatusEntry = entries.find((e) => e.health_status)
  const latestStatusMeta = getHealthStatusMeta(latestStatusEntry?.health_status)

  const scanCount = entries.filter((e) => e.entry_type === 'scan').length
  const noteCount = entries.filter((e) => e.entry_type !== 'scan').length
  const filteredEntries =
    filterType === 'scan'
      ? entries.filter((e) => e.entry_type === 'scan')
      : filterType === 'note'
      ? entries.filter((e) => e.entry_type !== 'scan')
      : entries

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Header Card */}
      <div className="garden-card rounded-[20px] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] inline-flex items-center gap-1.5 text-sm font-medium text-forest bg-sage px-3.5 py-1.5 rounded-full hover:bg-sage-strong/70 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to My Garden
          </button>

          <button
            type="button"
            onClick={onBack}
            aria-label="Close diary"
            title="Close"
            className="shrink-0 w-10 h-10 rounded-full bg-linen text-forest border border-border-soft flex items-center justify-center hover:bg-forest hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3.5">
          {plant.image_url ? (
            <img
              src={plant.image_url}
              alt={plant.plant_name}
              className="w-16 h-16 rounded-2xl object-cover border border-white shadow-sm shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-sage text-forest flex items-center justify-center shrink-0">
              <Sprout className="w-8 h-8" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-leaf uppercase tracking-wider">
                <BookOpen className="w-3.5 h-3.5" />
                Health Timeline
              </span>
              {latestStatusMeta && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold border px-2 py-0.5 rounded-full ${latestStatusMeta.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${latestStatusMeta.dot}`} />
                  {latestStatusMeta.label}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest truncate mt-0.5">
              {plant.plant_name}
            </h2>
            {plant.scientific_name && (
              <p className="text-xs italic text-moss truncate">{plant.scientific_name}</p>
            )}
          </div>
        </div>
      </div>

      {/* Add Note Form */}
      <form onSubmit={handleSaveEntry} className="garden-card rounded-[20px] p-5 sm:p-6 space-y-3.5">
        <h3 className="font-display text-xl font-normal text-forest">
          Add Diary Note
        </h3>

        {preparedPhoto ? (
          <div className="relative rounded-2xl overflow-hidden border border-border-soft bg-white">
            <img
              src={preparedPhoto.previewUrl}
              alt="Diary entry preview"
              className="w-full max-h-60 object-cover"
            />
            <span className="absolute bottom-2.5 left-2.5 text-[11px] font-semibold bg-forest/85 text-white px-2.5 py-1 rounded-full">
              Compressed: {formatBytes(preparedPhoto.size)} (was{' '}
              {formatBytes(preparedPhoto.originalSize)})
            </span>
            <button
              type="button"
              onClick={clearPhoto}
              className="absolute top-2.5 right-2.5 min-h-[34px] inline-flex items-center gap-1 bg-white/95 text-bark text-xs font-semibold px-3 py-1 rounded-full shadow"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <label className="min-h-[46px] flex items-center justify-center gap-2 bg-forest text-white text-sm font-semibold px-3 py-2.5 rounded-2xl cursor-pointer hover:bg-forest-dark active:scale-[0.98] transition">
              <Camera className="w-4 h-4 shrink-0" />
              <span>Take Photo</span>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
            <label className="min-h-[46px] flex items-center justify-center gap-2 bg-sage text-forest border border-sage-strong text-sm font-semibold px-3 py-2.5 rounded-2xl cursor-pointer hover:bg-sage-strong/70 active:scale-[0.98] transition">
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>From Gallery</span>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
          </div>
        )}

        {compressing && (
          <p className="text-xs font-medium text-forest flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-leaf" />
            Compressing photo for fast upload...
          </p>
        )}

        <div>
          <p className="text-xs font-semibold text-moss mb-1.5">
            Health status (optional)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {HEALTH_STATUS_OPTIONS.map((opt) => {
              const selected = noteStatus === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNoteStatus(selected ? '' : opt.value)}
                  className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                    selected
                      ? opt.activeBtn
                      : 'bg-white text-bark border-border-soft hover:bg-sage/60'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-moss mb-1" htmlFor="diary-date">
            Date
          </label>
          <input
            id="diary-date"
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-border-soft rounded-xl text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-moss" htmlFor="diary-note">
              Short note
            </label>
            <span className="text-[11px] text-moss">
              {note.length}/{MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id="diary-note"
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            placeholder="e.g. New green leaves after neem oil spray!"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-border-soft rounded-xl text-bark placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-leaf/40 resize-none"
          />
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-2xl p-3 text-sm break-words">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{errorMsg}</p>
          </div>
        )}

        {successMsg && (
          <p className="text-sm font-semibold text-forest bg-sage border border-sage-strong rounded-2xl p-3">
            {successMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || compressing}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 bg-forest text-white font-semibold py-2.5 rounded-2xl hover:bg-forest-dark active:scale-[0.99] disabled:opacity-50 transition shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving entry...
            </>
          ) : (
            'Save Entry'
          )}
        </button>
      </form>

      {/* Unified Health & Growth Timeline */}
      <section className="garden-card rounded-[20px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-display text-xl font-normal text-forest">
            Scans &amp; Notes Timeline
          </h3>
          {entries.length > 0 && (
            <span className="text-xs font-semibold bg-sage text-forest px-2.5 py-0.5 rounded-full">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
        </div>

        {entries.length > 0 && (
          <div className="flex gap-1.5 mb-4">
            {[
              { id: 'all', label: `All (${entries.length})` },
              { id: 'scan', label: `Scans (${scanCount})` },
              { id: 'note', label: `Notes (${noteCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  filterType === f.id
                    ? 'bg-forest text-white border-forest'
                    : 'bg-white text-moss border-border-soft hover:bg-sage/60 hover:text-forest'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-moss text-center py-8">Loading timeline...</p>
        ) : filteredEntries.length === 0 ? (
          <div className="text-center py-10 px-4 bg-white/60 rounded-2xl border border-dashed border-border-soft">
            <BookOpen className="w-9 h-9 text-forest/45 mx-auto mb-2" />
            <p className="text-sm font-semibold text-bark">
              {entries.length === 0 ? 'No entries yet' : `No ${filterType}s yet`}
            </p>
            <p className="text-xs text-moss mt-1">
              Add a diary note above or save a Plant Scan result to this plant.
            </p>
          </div>
        ) : (
          <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-sage-strong">
            {filteredEntries.map((entry) => {
              const isScan = entry.entry_type === 'scan'
              const statusMeta = getHealthStatusMeta(entry.health_status)

              return (
                <article key={entry.id} className="relative">
                  <span
                    className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full border-2 border-white shadow-sm flex items-center justify-center ${
                      statusMeta ? statusMeta.dot : 'bg-leaf'
                    }`}
                  />

                  <div className="bg-white border border-border-soft rounded-2xl p-4 space-y-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold bg-linen text-forest border border-border-soft px-2.5 py-0.5 rounded-full">
                          <Calendar className="w-3.5 h-3.5 text-leaf" />
                          {entry.entry_date}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            isScan
                              ? 'bg-[#e2edf5] text-[#24597c]'
                              : 'bg-sage text-forest'
                          }`}
                        >
                          {isScan ? <ScanLine className="w-3 h-3" /> : <BookOpen className="w-3 h-3" />}
                          {isScan ? 'Scan' : 'Note'}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() => handleDeleteEntry(entry)}
                        aria-label="Delete timeline entry"
                        className="min-h-[32px] inline-flex items-center gap-1 text-xs font-semibold text-terracotta bg-terracotta-soft/60 border border-terracotta/20 px-2.5 py-1 rounded-lg hover:bg-terracotta hover:text-white transition disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>

                    {entry.photo_path && (
                      <DiaryPhoto
                        signedUrl={signedUrls[entry.photo_path]}
                        alt={`${plant.plant_name} on ${entry.entry_date}`}
                      />
                    )}

                    {isScan && entry.problem_name && (
                      <div className="bg-terracotta-soft/60 border border-terracotta/20 rounded-xl p-2.5 text-xs">
                        <span className="font-bold text-terracotta uppercase tracking-wide block mb-0.5">
                          Problem
                        </span>
                        <p className="text-bark font-medium break-words">
                          {entry.problem_name}
                        </p>
                      </div>
                    )}

                    {isScan && entry.treatment_summary && (
                      <div className="bg-sage/55 border border-sage-strong rounded-xl p-2.5 text-xs">
                        <span className="font-bold text-forest uppercase tracking-wide block mb-0.5">
                          Treatment
                        </span>
                        <p className="text-bark whitespace-pre-wrap break-words leading-relaxed">
                          {entry.treatment_summary}
                        </p>
                      </div>
                    )}

                    {entry.note && (
                      <p className="text-sm text-bark whitespace-pre-wrap break-words leading-relaxed">
                        {entry.note}
                      </p>
                    )}

                    {/* Quick status updater (Sick / Recovering / Healthy) */}
                    <div className="pt-2 border-t border-border-soft flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-moss mr-1">
                        Status:
                      </span>
                      {HEALTH_STATUS_OPTIONS.map((opt) => {
                        const active = entry.health_status === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={updatingStatusId === entry.id}
                            onClick={() =>
                              handleUpdateStatus(
                                entry.id,
                                active ? null : opt.value
                              )
                            }
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition disabled:opacity-50 ${
                              active
                                ? opt.activeBtn
                                : 'bg-linen text-moss border-border-soft hover:bg-sage/60 hover:text-forest'
                            }`}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
