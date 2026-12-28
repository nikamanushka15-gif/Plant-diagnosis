import { useState, useEffect, useCallback } from 'react'

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getNotifiedSet(dateKey) {
  try {
    const raw = localStorage.getItem(`plant_app_notified_${dateKey}`)
    const arr = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(arr) ? arr : [])
  } catch {
    return new Set()
  }
}

function saveNotifiedSet(dateKey, set) {
  try {
    localStorage.setItem(`plant_app_notified_${dateKey}`, JSON.stringify([...set]))
  } catch {
    // Ignore storage quota errors
  }
}

export function useNotifications(reminders) {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [permission, setPermission] = useState(
    supported ? Notification.permission : 'unsupported'
  )
  const [notifyError, setNotifyError] = useState('')

  const requestPermission = useCallback(async () => {
    if (!supported) {
      setNotifyError('Your browser does not support notifications.')
      return 'unsupported'
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      setNotifyError('')
      return result
    } catch {
      setNotifyError('Could not request notification permission.')
      return Notification.permission
    }
  }, [supported])

  useEffect(() => {
    if (!supported || permission !== 'granted') return
    if (!reminders || reminders.length === 0) return

    const today = getLocalDateString()
    const notified = getNotifiedSet(today)
    const dueToday = reminders.filter(
      (r) => r.reminder_date === today && !r.completed && !notified.has(r.id)
    )

    if (dueToday.length === 0) return

    dueToday.forEach((r) => {
      try {
        new Notification('Plant Care Reminder', {
          body: `${r.plant_name}: ${r.task}`,
          icon: '/favicon.svg',
          tag: `reminder-${r.id}-${today}`,
        })
        notified.add(r.id)
      } catch {
        // Mobile Chrome may block direct `new Notification()` without a Service Worker
        setNotifyError(
          'Direct notifications are not available on this mobile browser, but today’s reminders are highlighted below.'
        )
      }
    })

    saveNotifiedSet(today, notified)
  }, [reminders, permission, supported])

  return { supported, permission, requestPermission, notifyError }
}
