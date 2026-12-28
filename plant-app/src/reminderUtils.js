// Pure helpers for repeating reminders using the existing `reminders` table
// (no database schema changes required).

export const REPEAT_OPTIONS = [
  { value: 0, label: 'Once (no repeat)' },
  { value: 1, label: 'Every day' },
  { value: 2, label: 'Every 2 days' },
  { value: 3, label: 'Every 3 days' },
  { value: 5, label: 'Every 5 days' },
  { value: 7, label: 'Every 7 days' },
  { value: 10, label: 'Every 10 days' },
  { value: 14, label: 'Every 14 days' },
  { value: 30, label: 'Every 30 days' },
  { value: 60, label: 'Every 60 days' },
]

const REPEAT_SUFFIX_RE = /\s*\(every\s+(?:(\d+)\s+days?|day)\)\s*$/i

export function toLocalDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysToLocalDate(dateStr, days) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  const base =
    y && m && d ? new Date(y, m - 1, d) : new Date()
  base.setDate(base.getDate() + Number(days || 0))
  return toLocalDateString(base)
}

export function formatRepeatLabel(days) {
  const n = Number(days)
  if (!n || n <= 0) return ''
  if (n === 1) return 'Every day'
  return `Every ${n} days`
}

export function parseTaskRepeat(task) {
  const raw = String(task || '').trim()
  const match = raw.match(REPEAT_SUFFIX_RE)
  if (!match) {
    return { label: raw, repeatDays: 0 }
  }
  const repeatDays = match[1] ? Number(match[1]) : 1
  const label = raw.replace(REPEAT_SUFFIX_RE, '').trim()
  return {
    label: label || raw,
    repeatDays: Number.isFinite(repeatDays) && repeatDays > 0 ? repeatDays : 0,
  }
}

export function formatTaskWithRepeat(task, intervalDays) {
  const { label } = parseTaskRepeat(task)
  const n = Number(intervalDays)
  if (!n || n <= 0) return label
  if (n === 1) return `${label} (every day)`
  return `${label} (every ${n} days)`
}

/**
 * Picks a sensible default watering repeat interval (in days) from plant care text.
 */
export function suggestWaterIntervalDays(wateringText) {
  const text = String(wateringText || '').toLowerCase()
  if (!text) return 2
  if (/very low|2\s*[–-]\s*3\s*weeks|bone dry|10\s*[–-]\s*14/.test(text)) return 10
  if (/low|7\s*[–-]\s*10|drought|sparingly|minimum/.test(text)) return 7
  if (/high|daily|every day|consistently moist|frequent/.test(text)) return 1
  if (/moderate|average/.test(text)) return 2
  return 2
}

/**
 * Marks a reminder completed and, if it repeats, schedules the next single occurrence
 * in the existing `reminders` table without creating duplicates.
 */
export async function completeReminderAndScheduleNext(supabase, reminder) {
  const { error: updateError } = await supabase
    .from('reminders')
    .update({ completed: true })
    .eq('id', reminder.id)

  if (updateError) {
    return { error: updateError, nextDate: null }
  }

  const { repeatDays } = parseTaskRepeat(reminder.task)
  if (!repeatDays || repeatDays <= 0) {
    return { error: null, nextDate: null }
  }

  const today = toLocalDateString()
  const baseDate =
    reminder.reminder_date && reminder.reminder_date > today
      ? reminder.reminder_date
      : today
  const nextDate = addDaysToLocalDate(baseDate, repeatDays)

  // Guard against duplicates from quick double-taps
  const { data: existing } = await supabase
    .from('reminders')
    .select('id')
    .eq('user_id', reminder.user_id)
    .eq('plant_name', reminder.plant_name)
    .eq('task', reminder.task)
    .eq('reminder_date', nextDate)
    .eq('completed', false)
    .limit(1)

  if (Array.isArray(existing) && existing.length > 0) {
    return { error: null, nextDate }
  }

  const { error: insertError } = await supabase.from('reminders').insert({
    user_id: reminder.user_id,
    plant_name: reminder.plant_name,
    task: reminder.task,
    reminder_date: nextDate,
    completed: false,
  })

  return { error: insertError || null, nextDate: insertError ? null : nextDate }
}
