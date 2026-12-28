import { useState, useEffect, useRef } from 'react'
import { Droplet, Leaf, Bell, Check, Loader2, ArrowRight, X, AlertCircle } from 'lucide-react'
import { supabase } from './supabaseClient'
import {
  REPEAT_OPTIONS,
  toLocalDateString,
  addDaysToLocalDate,
  formatTaskWithRepeat,
  suggestWaterIntervalDays,
} from './reminderUtils'

export default function PlantReminderOffer({
  user,
  plantName,
  wateringText,
  onCreated,
  onDismiss,
  onGoToReminders,
}) {
  const today = toLocalDateString()
  const [waterEnabled, setWaterEnabled] = useState(true)
  const [waterDate, setWaterDate] = useState(() => addDaysToLocalDate(today, 1))
  const [waterInterval, setWaterInterval] = useState(() =>
    suggestWaterIntervalDays(wateringText)
  )

  const [fertEnabled, setFertEnabled] = useState(true)
  const [fertDate, setFertDate] = useState(() => addDaysToLocalDate(today, 7))
  const [fertInterval, setFertInterval] = useState(30)

  const [saving, setSaving] = useState(false)
  const [createdCount, setCreatedCount] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')
  const panelRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onDismiss?.()
      }
    }
    const handleOutsideClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        onDismiss?.()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleOutsideClick)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [onDismiss])

  const handleCreate = async () => {
    const rows = []
    if (waterEnabled && waterDate) {
      rows.push({
        user_id: user.id,
        plant_name: plantName,
        task: formatTaskWithRepeat('Water', waterInterval),
        reminder_date: waterDate,
        completed: false,
      })
    }
    if (fertEnabled && fertDate) {
      rows.push({
        user_id: user.id,
        plant_name: plantName,
        task: formatTaskWithRepeat('Fertilize', fertInterval),
        reminder_date: fertDate,
        completed: false,
      })
    }

    if (rows.length === 0) {
      onDismiss?.()
      return
    }

    setSaving(true)
    setErrorMsg('')
    const { error } = await supabase.from('reminders').insert(rows)

    if (error) {
      console.error(error)
      setErrorMsg('Could not create reminders. Please try again.')
    } else {
      setCreatedCount(rows.length)
      onCreated?.()
    }
    setSaving(false)
  }

  if (createdCount > 0) {
    return (
      <div
        ref={panelRef}
        role="region"
        aria-label="Care reminders created"
        className="mt-4 bg-sage border border-sage-strong rounded-[18px] p-4 transition-all duration-200"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-leaf text-white flex items-center justify-center shrink-0">
              <Check className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-forest">
                {createdCount === 1
                  ? '1 care reminder created!'
                  : `${createdCount} care reminders created!`}
              </p>
              <p className="text-xs text-moss mt-0.5">
                Repeating tasks automatically schedule the next date when marked done.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close reminder panel"
            title="Close"
            className="shrink-0 w-9 h-9 rounded-full bg-white text-forest border border-sage-strong flex items-center justify-center hover:bg-forest hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {onGoToReminders && (
            <button
              type="button"
              onClick={onGoToReminders}
              className="min-h-[40px] inline-flex items-center gap-1.5 bg-forest text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-forest-dark transition"
            >
              View Care Schedule
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] text-xs font-semibold text-forest bg-white border border-sage-strong px-4 py-2 rounded-full hover:bg-linen transition"
          >
            Close
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={panelRef}
      role="region"
      aria-label="Set care reminders"
      className="mt-4 bg-linen border border-sage-strong rounded-[18px] p-4 space-y-3 transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sage text-forest flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <p className="font-display font-normal text-lg text-forest leading-tight">
              Set care reminders?
            </p>
            <p className="text-xs text-moss mt-0.5">
              Create watering &amp; fertiliser reminders for{' '}
              <span className="font-medium text-bark">{plantName}</span>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close reminder prompt"
          title="Close"
          className="shrink-0 w-9 h-9 rounded-full bg-white text-forest border border-border-soft flex items-center justify-center hover:bg-forest hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Watering toggle + schedule */}
      <div
        className={`rounded-2xl border p-3 transition ${
          waterEnabled ? 'bg-white border-sage-strong' : 'bg-white/50 border-border-soft opacity-75'
        }`}
      >
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={waterEnabled}
            onChange={(e) => setWaterEnabled(e.target.checked)}
            className="w-4 h-4 accent-forest rounded"
          />
          <Droplet className="w-4 h-4 text-leaf shrink-0" />
          <span className="text-sm font-semibold text-bark">Watering reminder</span>
        </label>

        {waterEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5 pl-6">
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Start date
              </label>
              <input
                type="date"
                value={waterDate}
                onChange={(e) => setWaterDate(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-linen/60 border border-border-soft rounded-xl focus:outline-none focus:ring-2 focus:ring-leaf/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Repeat
              </label>
              <select
                value={waterInterval}
                onChange={(e) => setWaterInterval(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-linen/60 border border-border-soft rounded-xl focus:outline-none focus:ring-2 focus:ring-leaf/40"
              >
                {REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Fertiliser toggle + schedule */}
      <div
        className={`rounded-2xl border p-3 transition ${
          fertEnabled ? 'bg-white border-sage-strong' : 'bg-white/50 border-border-soft opacity-75'
        }`}
      >
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={fertEnabled}
            onChange={(e) => setFertEnabled(e.target.checked)}
            className="w-4 h-4 accent-forest rounded"
          />
          <Leaf className="w-4 h-4 text-leaf shrink-0" />
          <span className="text-sm font-semibold text-bark">Fertiliser reminder</span>
        </label>

        {fertEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2.5 pl-6">
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Start date
              </label>
              <input
                type="date"
                value={fertDate}
                onChange={(e) => setFertDate(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-linen/60 border border-border-soft rounded-xl focus:outline-none focus:ring-2 focus:ring-leaf/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Repeat
              </label>
              <select
                value={fertInterval}
                onChange={(e) => setFertInterval(Number(e.target.value))}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-linen/60 border border-border-soft rounded-xl focus:outline-none focus:ring-2 focus:ring-leaf/40"
              >
                {REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 text-xs text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-xl p-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          onClick={handleCreate}
          disabled={saving || (!waterEnabled && !fertEnabled)}
          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-leaf text-white text-sm font-semibold px-4 py-2.5 rounded-2xl hover:bg-leaf-hover disabled:opacity-50 transition shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Create Reminders'
          )}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          disabled={saving}
          className="min-h-[44px] text-sm font-semibold text-moss bg-white border border-border-soft px-4 py-2.5 rounded-2xl hover:bg-sage/50 hover:text-forest transition"
        >
          Not now
        </button>
      </div>
    </div>
  )
}
