import { Flame, Trophy, Award, CheckCircle2 } from 'lucide-react'
import { calculateCareStreak } from './streakUtils'

export default function CareStreakCard({
  reminders = [],
  plantCount = 0,
  compact = false,
}) {
  const { currentStreak, bestStreak, totalCompleted, badges, earnedCount } =
    calculateCareStreak(reminders, plantCount)

  return (
    <section className="garden-card rounded-[20px] p-5 w-full h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-[12px] bg-gold-soft text-gold flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-normal text-forest leading-tight">
              Care Streak &amp; Badges
            </h3>
            <p className="text-xs text-moss">
              {earnedCount} of {badges.length} badges earned
            </p>
          </div>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5 mb-4">
        <div className="bg-gold-soft border border-gold/25 rounded-[14px] p-3 text-center">
          <p className="font-display text-xl text-[#7d5526] leading-none flex items-center justify-center gap-1">
            <Flame className="w-4 h-4 text-gold" />
            {currentStreak}
          </p>
          <p className="text-[11px] font-medium text-[#7d5526]/85 mt-1">
            Current Streak
          </p>
        </div>
        <div className="bg-sage border border-sage-strong rounded-[14px] p-3 text-center">
          <p className="font-display text-xl text-forest leading-none flex items-center justify-center gap-1">
            <Trophy className="w-4 h-4 text-leaf" />
            {bestStreak}
          </p>
          <p className="text-[11px] font-medium text-forest/85 mt-1">Best Streak</p>
        </div>
        <div className="bg-linen border border-border-soft rounded-[14px] p-3 text-center">
          <p className="font-display text-xl text-bark leading-none flex items-center justify-center gap-1">
            <CheckCircle2 className="w-4 h-4 text-leaf" />
            {totalCompleted}
          </p>
          <p className="text-[11px] font-medium text-moss mt-1">Done</p>
        </div>
      </div>

      {/* Badges Grid */}
      <div
        className={`grid gap-2.5 mt-auto ${
          compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-2xl border p-3 flex items-start gap-2 transition ${
              badge.earned
                ? 'bg-sage/80 border-sage-strong text-forest'
                : 'bg-white/55 border-border-soft text-moss opacity-65'
            }`}
          >
            <Award
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                badge.earned ? 'text-amber-warm' : 'text-moss/60'
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold leading-snug break-words">
                {badge.label}
              </p>
              <p className="text-[11px] mt-0.5 leading-snug">
                {badge.earned ? 'Earned' : badge.requirement}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
