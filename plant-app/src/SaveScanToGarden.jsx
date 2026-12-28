import { useState, useEffect } from 'react'
import { BookmarkPlus, Check, Loader2, AlertCircle, Sprout } from 'lucide-react'
import { supabase } from './supabaseClient'
import { getLocalDateString } from './useNotifications'
import { compressImageToBlob } from './imageUtils'
import { HEALTH_STATUS_OPTIONS } from './healthStatus'

const BUCKET = 'plant-diary'

function formatSupabaseError(error, fallback) {
  if (!error) return fallback
  const parts = [error.code ? `[${error.code}]` : null, error.message || fallback].filter(Boolean)
  return parts.join(' — ')
}

export default function SaveScanToGarden({
  user,
  imageFile,
  plantLabel,
  problemName,
  treatmentSummary,
  gardenRefreshKey,
  onGoToGarden,
}) {
  const [plants, setPlants] = useState([])
  const [loadingPlants, setLoadingPlants] = useState(true)
  const [selectedPlantId, setSelectedPlantId] = useState('')
  const [status, setStatus] = useState(() => (problemName ? 'sick' : 'healthy'))
  const [entryDate, setEntryDate] = useState(() => getLocalDateString())
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!user?.id) return
    let active = true

    const loadGarden = async () => {
      const { data, error } = await supabase
        .from('my_garden')
        .select('id, plant_name, scientific_name')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (!active) return
      if (!error) {
        const list = data || []
        setPlants(list)
        if (list.length > 0) {
          const needle = String(plantLabel || '').toLowerCase()
          const matched = needle
            ? list.find(
                (p) =>
                  needle.includes((p.plant_name || '').toLowerCase()) ||
                  (p.scientific_name &&
                    needle.includes(p.scientific_name.toLowerCase()))
              )
            : null
          setSelectedPlantId(String((matched || list[0]).id))
        }
      }
      setLoadingPlants(false)
    }

    loadGarden()
    return () => {
      active = false
    }
  }, [user?.id, plantLabel, gardenRefreshKey])

  const handleSave = async () => {
    if (!selectedPlantId || saving || saved) return
    setSaving(true)
    setErrorMsg('')

    let uploadedPath = null

    try {
      if (imageFile) {
        const { blob, mimeType, ext } = await compressImageToBlob(imageFile, {
          maxDim: 1080,
          quality: 0.78,
        })
        const rand = Math.random().toString(36).slice(2, 8)
        uploadedPath = `${user.id}/${selectedPlantId}/${Date.now()}-${rand}.${ext}`

        const { error: uploadErr } = await supabase.storage
          .from(BUCKET)
          .upload(uploadedPath, blob, { contentType: mimeType, upsert: false })

        if (uploadErr) {
          throw new Error(formatSupabaseError(uploadErr, 'Could not upload scan photo.'))
        }
      }

      const { error: insertErr } = await supabase.from('plant_diary').insert({
        user_id: user.id,
        garden_plant_id: Number(selectedPlantId),
        entry_date: entryDate,
        note: note.trim(),
        photo_path: uploadedPath,
        entry_type: 'scan',
        health_status: status,
        problem_name: problemName || null,
        treatment_summary: treatmentSummary || null,
      })

      if (insertErr) {
        if (uploadedPath) {
          await supabase.storage.from(BUCKET).remove([uploadedPath])
        }
        throw new Error(
          formatSupabaseError(insertErr, 'Could not save scan to health timeline.')
        )
      }

      setSaved(true)
    } catch (err) {
      console.error('Save scan error:', err)
      setErrorMsg(err?.message || 'Could not save scan.')
    }

    setSaving(false)
  }

  if (loadingPlants) {
    return null
  }

  if (plants.length === 0) {
    return (
      <div className="bg-linen/80 border border-dashed border-sage-strong rounded-2xl p-4 text-center">
        <Sprout className="w-6 h-6 text-forest/60 mx-auto mb-1" />
        <p className="text-sm font-semibold text-bark">
          Want to track this plant&apos;s recovery?
        </p>
        <p className="text-xs text-moss mt-0.5">
          Add the plant to My Garden first, then save scans to its Health Timeline.
        </p>
      </div>
    )
  }

  if (saved) {
    return (
      <div className="bg-sage border border-sage-strong rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-forest font-semibold text-sm">
          <Check className="w-4 h-4 text-leaf shrink-0" />
          <span>Scan saved to Plant Health Timeline!</span>
        </div>
        {onGoToGarden && (
          <button
            type="button"
            onClick={onGoToGarden}
            className="min-h-[38px] text-xs font-semibold bg-forest text-white px-4 py-2 rounded-full hover:bg-forest-dark transition"
          >
            Open My Garden
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="bg-linen/80 border border-sage-strong rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-forest">
        <BookmarkPlus className="w-4 h-4 text-leaf shrink-0" />
        <h4 className="font-display font-normal text-lg">
          Save Scan to My Garden
        </h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-moss mb-1">
            Plant
          </label>
          <select
            value={selectedPlantId}
            onChange={(e) => setSelectedPlantId(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 bg-white border border-border-soft rounded-xl text-sm text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
          >
            {plants.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.plant_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-moss mb-1">
            Date
          </label>
          <input
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 bg-white border border-border-soft rounded-xl text-sm text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
          />
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold text-moss mb-1.5">
          Plant status (your choice)
        </p>
        <div className="grid grid-cols-3 gap-2">
          {HEALTH_STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatus(opt.value)}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold transition ${
                status === opt.value
                  ? opt.activeBtn
                  : 'bg-white text-bark border-border-soft hover:bg-sage/60'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-moss mb-1">
          Optional note
        </label>
        <input
          type="text"
          maxLength={300}
          placeholder="e.g. Started neem oil spray today"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full min-h-[42px] px-3 py-2 bg-white border border-border-soft rounded-xl text-sm text-bark focus:outline-none focus:ring-2 focus:ring-leaf/40"
        />
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-xl p-2.5 text-xs break-words">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving || !selectedPlantId}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-forest text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-forest-dark disabled:opacity-55 transition shadow-sm"
      >
        {saving ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving to timeline...
          </>
        ) : (
          'Save to Health Timeline'
        )}
      </button>
    </div>
  )
}
