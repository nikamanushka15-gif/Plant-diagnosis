import { useState, useEffect } from 'react'
import {
  Bell,
  BellOff,
  Check,
  Trash2,
  AlertCircle,
  Plus,
  Repeat,
  Droplet,
  Leaf,
  Scissors,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { useNotifications, getLocalDateString } from './useNotifications'
import {
  REPEAT_OPTIONS,
  addDaysToLocalDate,
  formatRepeatLabel,
  formatTaskWithRepeat,
  parseTaskRepeat,
  completeReminderAndScheduleNext,
} from './reminderUtils'
import CareStreakCard from './CareStreakCard'

const QUICK_TASKS = ['Water', 'Fertilize', 'Spray Neem Oil', 'Prune']

function getTaskIcon(taskLabel) {
  const lower = String(taskLabel || '').toLowerCase()
  if (/water/.test(lower)) {
    return { Icon: Droplet, style: 'bg-sage text-leaf' }
  }
  if (/prune|trim|cut/.test(lower)) {
    return { Icon: Scissors, style: 'bg-gold-soft text-[#8a602d]' }
  }
  return { Icon: Leaf, style: 'bg-sage text-forest' }
}

function buildUpcomingDays(todayStr) {
  const days = []
  for (let i = 0; i < 7; i += 1) {
    const dateStr = addDaysToLocalDate(todayStr, i)
    const [y, m, d] = dateStr.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    days.push({
      dateStr,
      weekday: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNum: d,
      isToday: i === 0,
    })
  }
  return days
}

export default function Reminders({ user, refreshKey = 0, onRemindersChanged }) {
  const [reminders, setReminders] = useState([])
  const [plantCount, setPlantCount] = useState(0)
  const [plantName, setPlantName] = useState('')
  const [task, setTask] = useState('')
  const [reminderDate, setReminderDate] = useState(() => getLocalDateString())
  const [repeatDays, setRepeatDays] = useState(0)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const { supported, permission, requestPermission, notifyError } =
    useNotifications(reminders)

  useEffect(() => {
    let active = true

    const loadReminders = async () => {
      const [{ data, error }, gardenCountRes] = await Promise.all([
        supabase
          .from('reminders')
          .select('*')
          .eq('user_id', user.id)
          .order('reminder_date', { ascending: true }),
        supabase
          .from('my_garden')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id),
      ])

      if (!active) return
      if (error) {
        console.error(error)
        setErrorMsg('Could not load reminders.')
      } else {
        setReminders(data || [])
        setErrorMsg('')
      }
      if (!gardenCountRes.error) {
        setPlantCount(gardenCountRes.count ?? 0)
      }
      setFetching(false)
    }

    loadReminders()
    return () => {
      active = false
    }
  }, [user.id, refreshKey, reloadKey])

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!plantName.trim() || !task.trim() || !reminderDate) {
      setErrorMsg('Please fill in the plant name, task, and date.')
      return
    }
    setLoading(true)
    setErrorMsg('')
    setInfoMsg('')

    const finalTask = formatTaskWithRepeat(task.trim(), repeatDays)

    const { error } = await supabase.from('reminders').insert({
      user_id: user.id,
      plant_name: plantName.trim(),
      task: finalTask,
      reminder_date: reminderDate,
      completed: false,
    })

    if (error) {
      console.error(error)
      setErrorMsg('Could not add reminder. Please try again.')
    } else {
      setPlantName('')
      setTask('')
      setReminderDate(getLocalDateString())
      setRepeatDays(0)
      setReloadKey((k) => k + 1)
      onRemindersChanged?.()
    }
    setLoading(false)
  }

  const toggleComplete = async (reminder) => {
    setErrorMsg('')
    setInfoMsg('')

    if (!reminder.completed) {
      const { error, nextDate } = await completeReminderAndScheduleNext(
        supabase,
        reminder
      )
      if (error) {
        console.error(error)
        setErrorMsg('Could not update reminder.')
      } else {
        if (nextDate) {
          setInfoMsg(`Done! Next reminder scheduled for ${nextDate}.`)
        }
        setReloadKey((k) => k + 1)
        onRemindersChanged?.()
      }
      return
    }

    const { error } = await supabase
      .from('reminders')
      .update({ completed: false })
      .eq('id', reminder.id)

    if (error) {
      console.error(error)
      setErrorMsg('Could not update reminder.')
    } else {
      setReloadKey((k) => k + 1)
      onRemindersChanged?.()
    }
  }

  const deleteReminder = async (id) => {
    if (!window.confirm('Delete this reminder?')) return
    setErrorMsg('')
    const { error } = await supabase.from('reminders').delete().eq('id', id)
    if (error) {
      console.error(error)
      setErrorMsg('Could not delete reminder.')
    } else {
      setReloadKey((k) => k + 1)
      onRemindersChanged?.()
    }
  }

  const today = getLocalDateString()
  const upcomingDays = buildUpcomingDays(today)
  const isOverdue = (date, completed) => !completed && Boolean(date) && date < today
  const isDueToday = (date, completed) => !completed && date === today

  const todayCount = reminders.filter((r) => isDueToday(r.reminder_date, r.completed)).length
  const overdueCount = reminders.filter((r) => isOverdue(r.reminder_date, r.completed)).length
  const doneCount = reminders.filter((r) => r.completed).length

  return (
    <div className="space-y-5">
      <div className="garden-card rounded-[22px] p-5 sm:p-7 w-full">
        <div className="flex items-start justify-between gap-2 mb-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-leaf mb-1">
              Daily Schedule
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
              Care Reminders
            </h2>
            <p className="text-sm text-moss mt-1">
              Keep track of watering, fertilizing, and pruning.
            </p>
          </div>

          {supported && permission === 'granted' && (
            <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium bg-sage text-forest border border-sage-strong px-3 py-1 rounded-full">
              <Bell className="w-3.5 h-3.5" />
              On
            </span>
          )}
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-gold-soft border border-gold/25 rounded-[16px] p-3.5 text-center">
            <p className="font-display text-2xl text-[#7d5526] leading-none">{todayCount}</p>
            <p className="text-[11px] font-medium text-[#7d5526]/85 mt-1">Today</p>
          </div>
          <div className="bg-terracotta-soft border border-terracotta/25 rounded-[16px] p-3.5 text-center">
            <p className="font-display text-2xl text-terracotta leading-none">{overdueCount}</p>
            <p className="text-[11px] font-medium text-terracotta/85 mt-1">Overdue</p>
          </div>
          <div className="bg-sage border border-sage-strong rounded-[16px] p-3.5 text-center">
            <p className="font-display text-2xl text-forest leading-none">{doneCount}</p>
            <p className="text-[11px] font-medium text-forest/85 mt-1">Done</p>
          </div>
        </div>

        {/* Calendar-Style 7-Day Date Selector */}
        <div className="mb-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-moss mb-2">
            Pick a date
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {upcomingDays.map((day) => {
              const selected = reminderDate === day.dateStr
              const hasTask = reminders.some(
                (r) => !r.completed && r.reminder_date === day.dateStr
              )
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setReminderDate(day.dateStr)}
                  className={`min-h-[60px] rounded-[14px] border flex flex-col items-center justify-center gap-0.5 transition ${
                    selected
                      ? 'bg-forest text-white border-forest shadow-sm'
                      : 'bg-linen/70 text-bark border-border-soft hover:bg-sage/60'
                  }`}
                >
                  <span
                    className={`text-[10px] font-medium ${
                      selected ? 'text-sage-strong' : 'text-moss'
                    }`}
                  >
                    {day.isToday ? 'Today' : day.weekday}
                  </span>
                  <span className="font-display text-base leading-tight">
                    {day.dayNum}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      hasTask
                        ? selected
                          ? 'bg-gold'
                          : 'bg-leaf'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              )
            })}
          </div>
        </div>

        {supported && permission === 'default' && (
          <button
            type="button"
            onClick={requestPermission}
            className="w-full min-h-[44px] mb-4 flex items-center justify-center gap-2 bg-sage text-forest border border-sage-strong text-sm font-medium rounded-[16px] px-3 py-2 hover:bg-sage-strong/60 transition"
          >
            <Bell className="w-4 h-4" />
            Enable Browser Notifications
          </button>
        )}

        {permission === 'denied' && (
          <div className="mb-4 flex items-start gap-2 bg-gold-soft border border-gold/30 text-[#7d5526] rounded-[16px] p-3 text-xs">
            <BellOff className="w-4 h-4 shrink-0 mt-0.5" />
            <p>Notifications are blocked in your browser. Allow them in site settings to get alerts.</p>
          </div>
        )}

        {notifyError && (
          <p className="mb-4 text-xs text-[#7d5526] bg-gold-soft border border-gold/30 rounded-[16px] p-3">
            {notifyError}
          </p>
        )}

        {/* Add Reminder Form */}
        <form
          onSubmit={handleAdd}
          className="mb-6 bg-linen/75 border border-border-soft rounded-[18px] p-4 space-y-3"
        >
          <p className="text-[11px] font-medium text-forest uppercase tracking-[0.12em]">
            New Reminder
          </p>
          <input
            type="text"
            placeholder="Plant name (e.g. Tulsi, Rose)"
            value={plantName}
            onChange={(e) => setPlantName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-border-soft rounded-[12px] text-bark placeholder:text-moss/65 focus:outline-none focus:ring-2 focus:ring-leaf/35"
            required
          />
          <input
            type="text"
            placeholder="Task (e.g. Water the plant)"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-border-soft rounded-[12px] text-bark placeholder:text-moss/65 focus:outline-none focus:ring-2 focus:ring-leaf/35"
            required
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TASKS.map((qt) => (
              <button
                key={qt}
                type="button"
                onClick={() => setTask(qt)}
                className="text-xs font-medium bg-white text-forest border border-sage-strong px-3 py-1.5 rounded-full hover:bg-sage transition"
              >
                + {qt}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Date
              </label>
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-border-soft rounded-[12px] text-bark focus:outline-none focus:ring-2 focus:ring-leaf/35"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-moss mb-1">
                Repeat
              </label>
              <select
                value={repeatDays}
                onChange={(e) => setRepeatDays(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-border-soft rounded-[12px] text-bark focus:outline-none focus:ring-2 focus:ring-leaf/35"
              >
                {REPEAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 bg-forest text-white font-medium py-2.5 rounded-[14px] hover:bg-forest-dark disabled:opacity-60 transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {loading ? 'Adding...' : 'Add Reminder'}
          </button>
        </form>

        {infoMsg && (
          <div className="mb-4 flex items-center gap-2 bg-sage border border-sage-strong text-forest rounded-[14px] p-3 text-sm font-medium">
            <Repeat className="w-4 h-4 shrink-0 text-leaf" />
            <p>{infoMsg}</p>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-[14px] p-3 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{errorMsg}</p>
          </div>
        )}

        <div className="space-y-2.5">
          {fetching ? (
            <p className="text-moss text-sm text-center py-6">Loading reminders...</p>
          ) : reminders.length === 0 ? (
            <p className="text-moss text-sm text-center py-8 bg-linen/70 rounded-[16px] border border-dashed border-border-soft">
              No reminders yet. Add your first reminder above.
            </p>
          ) : (
            reminders.map((r) => {
              const overdue = isOverdue(r.reminder_date, r.completed)
              const dueToday = isDueToday(r.reminder_date, r.completed)
              const { label: cleanTask, repeatDays: rDays } = parseTaskRepeat(r.task)
              const { Icon: TaskIcon, style: taskIconStyle } = getTaskIcon(cleanTask)

              return (
                <div
                  key={r.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[16px] border border-l-4 ${
                    r.completed
                      ? 'bg-linen/55 border-border-soft border-l-moss/40'
                      : overdue
                      ? 'bg-terracotta-soft/50 border-terracotta/20 border-l-terracotta'
                      : dueToday
                      ? 'bg-gold-soft/70 border-gold/25 border-l-gold'
                      : 'bg-white border-border-soft border-l-leaf'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 mt-0.5 ${
                        r.completed ? 'bg-linen text-moss/70' : taskIconStyle
                      }`}
                    >
                      <TaskIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-medium text-sm break-words ${
                          r.completed ? 'line-through text-moss' : 'text-bark'
                        }`}
                      >
                        {r.plant_name} — {cleanTask}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-moss">
                        <span>{r.reminder_date}</span>
                        {overdue && (
                          <span className="font-medium text-terracotta">• Overdue</span>
                        )}
                        {dueToday && (
                          <span className="font-medium text-[#8a602d]">• Today</span>
                        )}
                        {rDays > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-white text-forest border border-sage-strong px-2 py-0.5 rounded-full">
                            <Repeat className="w-3 h-3" />
                            {formatRepeatLabel(rDays)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => toggleComplete(r)}
                      className={`min-h-[38px] inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                        r.completed
                          ? 'bg-white border border-border-soft text-forest hover:bg-sage'
                          : 'bg-forest text-white hover:bg-forest-dark'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {r.completed ? 'Undo' : 'Done'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReminder(r.id)}
                      aria-label="Delete reminder"
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-terracotta/25 text-terracotta hover:bg-terracotta-soft transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      <CareStreakCard reminders={reminders} plantCount={plantCount} />
    </div>
  )
}
