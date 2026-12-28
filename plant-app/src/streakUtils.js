import { addDaysToLocalDate, toLocalDateString } from './reminderUtils.js'

/**
 * Computes care streaks and simple gardening badges from existing completed
 * reminders (and plant count). Pure function — zero database changes.
 */
export function calculateCareStreak(
  reminders = [],
  plantCount = 0,
  todayStr = toLocalDateString()
) {
  const completedRows = (reminders || []).filter((r) => r && r.completed)
  const totalCompleted = completedRows.length

  const uniqueDates = Array.from(
    new Set(
      completedRows
        .map((r) => String(r.reminder_date || '').slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort()

  // Compute best consecutive-day streak across history
  let bestStreak = 0
  let running = 0
  for (let i = 0; i < uniqueDates.length; i += 1) {
    if (i > 0 && addDaysToLocalDate(uniqueDates[i - 1], 1) === uniqueDates[i]) {
      running += 1
    } else {
      running = 1
    }
    if (running > bestStreak) bestStreak = running
  }

  // Compute current active streak (anchored to today or yesterday)
  const dateSet = new Set(uniqueDates)
  let currentStreak = 0
  let cursor = dateSet.has(todayStr)
    ? todayStr
    : dateSet.has(addDaysToLocalDate(todayStr, -1))
    ? addDaysToLocalDate(todayStr, -1)
    : null

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1
    cursor = addDaysToLocalDate(cursor, -1)
  }

  const badges = [
    {
      id: 'first-sprout',
      label: 'First Sprout',
      requirement: '1 task done',
      earned: totalCompleted >= 1,
    },
    {
      id: 'streak-3',
      label: '3-Day Streak',
      requirement: '3 days in a row',
      earned: bestStreak >= 3,
    },
    {
      id: 'streak-7',
      label: '7-Day Streak',
      requirement: '7 days in a row',
      earned: bestStreak >= 7,
    },
    {
      id: 'green-thumb',
      label: 'Green Thumb',
      requirement: '10 tasks done',
      earned: totalCompleted >= 10,
    },
    {
      id: 'care-champ',
      label: 'Care Champion',
      requirement: '25 tasks done',
      earned: totalCompleted >= 25,
    },
    {
      id: 'collector',
      label: 'Plant Collector',
      requirement: '5+ plants saved',
      earned: Number(plantCount || 0) >= 5,
    },
  ]

  return {
    currentStreak,
    bestStreak,
    totalCompleted,
    badges,
    earnedCount: badges.filter((b) => b.earned).length,
  }
}
