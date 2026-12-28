import { useState } from 'react'
import { CalendarDays, MapPin, Sprout, ArrowRight } from 'lucide-react'
import { MONTHS, getSeasonGuide } from './seasonUtils'
import { useOpenPlantPhoto } from './wikimediaPhoto'

function SeasonPlantCard({ plant, onSelect }) {
  const openPhoto = useOpenPlantPhoto(plant)
  const [failedUrl, setFailedUrl] = useState('')
  const imgUrl = openPhoto?.url && failedUrl !== openPhoto.url ? openPhoto.url : ''

  return (
    <button
      type="button"
      onClick={() => onSelect(plant)}
      className="bg-white border border-border-soft rounded-2xl overflow-hidden text-left flex flex-col hover:border-sage-strong hover:shadow-md transition"
    >
      <div className="relative w-full aspect-[4/3] bg-gradient-to-br from-sage to-[#d4e5d7] flex items-center justify-center overflow-hidden">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={plant.englishName}
            onError={() => setFailedUrl(imgUrl)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Sprout className="w-9 h-9 text-forest/55" />
        )}
        <span className="absolute top-2 left-2 text-[10px] font-semibold bg-white/95 text-forest px-2 py-0.5 rounded-full shadow-sm">
          {plant.category.split(' ')[0]}
        </span>
      </div>
      <div className="p-3 flex flex-col flex-1 w-full">
        <p className="font-display font-normal text-sm text-forest truncate">
          {plant.englishName}
        </p>
        <p className="text-xs text-moss truncate">{plant.marathiName}</p>
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-leaf">
          Care guide
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </button>
  )
}

export default function SeasonGuide({ profileCity = '', onSelectPlant }) {
  const currentMonth = new Date().getMonth() + 1
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)

  const guide = getSeasonGuide(selectedMonth, profileCity)

  return (
    <div className="space-y-5">
      <section className="garden-card rounded-[20px] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
                Season Guide
              </h2>
              <p className="text-sm text-moss mt-0.5">
                What to plant in {guide.monthName}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-sage text-forest border border-sage-strong px-3 py-1 rounded-full">
            <MapPin className="w-3.5 h-3.5" />
            {guide.zone.label}
          </span>
        </div>

        {/* Month Selector */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-4">
          {MONTHS.map((name, idx) => {
            const mNum = idx + 1
            const active = selectedMonth === mNum
            return (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedMonth(mNum)}
                className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? 'bg-forest text-white border-forest shadow-sm'
                    : 'bg-white text-moss border-border-soft hover:bg-sage/60 hover:text-forest'
                }`}
              >
                {name.slice(0, 3)}
                {mNum === currentMonth ? ' •' : ''}
              </button>
            )
          })}
        </div>

        {/* Season Summary Banner */}
        <div className="bg-amber-soft/75 border border-amber-warm/25 rounded-2xl p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#7d5526]">
            {guide.seasonLabel} · {guide.monthName}
          </p>
          <p className="text-sm text-bark mt-1 leading-relaxed">{guide.tip}</p>
          {!profileCity && (
            <p className="text-[11px] text-moss mt-1.5">
              Tip: Add your city in My Profile for regional climate advice.
            </p>
          )}
        </div>
      </section>

      <section className="garden-card rounded-[20px] p-5 sm:p-7">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-normal text-forest">
            Best to Plant ({guide.plants.length})
          </h3>
          <span className="text-xs text-moss">Tap for full care</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {guide.plants.map((plant) => (
            <SeasonPlantCard
              key={plant.id}
              plant={plant}
              onSelect={onSelectPlant}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
