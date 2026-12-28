import { useState } from 'react'
import { Sparkles, Sprout, RotateCcw, ArrowRight, Check } from 'lucide-react'
import { QUIZ_STEPS, recommendPlantsFromQuiz } from './quizUtils'
import { useOpenPlantPhoto } from './wikimediaPhoto'

function QuizPlantCard({ plant, reason, onSelect }) {
  const openPhoto = useOpenPlantPhoto(plant)
  const [failedUrl, setFailedUrl] = useState('')
  const imgUrl = openPhoto?.url && failedUrl !== openPhoto.url ? openPhoto.url : ''

  return (
    <div className="bg-linen/60 border border-border-soft rounded-2xl overflow-hidden flex flex-col hover:border-sage-strong hover:bg-white hover:shadow-md transition">
      <div className="relative w-full aspect-[4/3] bg-gradient-to-br from-sage to-[#d4e5d7] flex items-center justify-center overflow-hidden">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={plant.englishName}
            onError={() => setFailedUrl(imgUrl)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Sprout className="w-10 h-10 text-forest/55" />
        )}
        <span className="absolute top-2 left-2 text-[10px] font-semibold bg-white/95 text-forest px-2 py-0.5 rounded-full shadow-sm">
          {plant.category.split(' ')[0]}
        </span>
      </div>
      <div className="p-3.5 flex flex-col flex-1">
        <p className="font-display font-normal text-base text-forest truncate">
          {plant.englishName}
        </p>
        <p className="text-xs text-moss truncate">
          {plant.marathiName} · <span className="italic">{plant.scientificName}</span>
        </p>
        <p className="text-xs font-medium text-leaf mt-2 bg-sage/75 border border-sage-strong rounded-lg px-2.5 py-1">
          {reason}
        </p>
        <button
          type="button"
          onClick={() => onSelect(plant)}
          className="mt-3 w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 bg-forest text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-forest-dark transition"
        >
          View care &amp; add
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

export default function PlantQuiz({ onSelectPlant }) {
  const [answers, setAnswers] = useState({ space: '', sunlight: '', time: '' })
  const [showResults, setShowResults] = useState(false)

  const allAnswered = Boolean(answers.space && answers.sunlight && answers.time)
  const recommendations = showResults ? recommendPlantsFromQuiz(answers) : []

  const handleChoose = (stepId, value) => {
    setAnswers((prev) => ({ ...prev, [stepId]: value }))
    setShowResults(false)
  }

  const handleReset = () => {
    setAnswers({ space: '', sunlight: '', time: '' })
    setShowResults(false)
  }

  return (
    <div className="garden-card rounded-[20px] p-5 sm:p-7 w-full">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-[14px] bg-sage text-forest flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
              Which plant suits my home?
            </h2>
            <p className="text-sm text-moss mt-0.5">
              Answer 3 quick questions to get matched from our 50 Indian garden plants.
            </p>
          </div>
        </div>

        {(answers.space || answers.sunlight || answers.time) && (
          <button
            type="button"
            onClick={handleReset}
            className="shrink-0 min-h-[36px] inline-flex items-center gap-1 text-xs font-semibold text-moss bg-linen border border-border-soft px-3 py-1.5 rounded-full hover:text-forest"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="space-y-5">
        {QUIZ_STEPS.map((step, index) => (
          <div key={step.id}>
            <p className="text-sm font-bold text-bark mb-2.5">
              {index + 1}. {step.question}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {step.options.map((opt) => {
                const selected = answers[step.id] === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleChoose(step.id, opt.value)}
                    className={`min-h-[60px] text-left rounded-2xl border p-3.5 transition flex items-start justify-between gap-2 ${
                      selected
                        ? 'bg-forest text-white border-forest shadow-sm'
                        : 'bg-linen/60 text-bark border-border-soft hover:bg-sage/70 hover:border-sage-strong'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-tight">{opt.label}</p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          selected ? 'text-white/80' : 'text-moss'
                        }`}
                      >
                        {opt.hint}
                      </p>
                    </div>
                    {selected && <Check className="w-4 h-4 shrink-0 mt-0.5" />}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={!allAnswered}
        onClick={() => setShowResults(true)}
        className="w-full min-h-[48px] mt-6 flex items-center justify-center gap-2 bg-leaf text-white font-semibold py-3 rounded-2xl hover:bg-leaf-hover active:scale-[0.99] disabled:opacity-45 transition shadow-sm"
      >
        <Sparkles className="w-4 h-4" />
        Find My Plants
      </button>

      {showResults && (
        <div className="mt-6 pt-5 border-t border-border-soft">
          <h3 className="font-display text-xl font-normal text-forest mb-1">
            Top Matches for Your Home
          </h3>
          <p className="text-xs text-moss mb-4">
            Tap any plant to view full care tips and add it to My Garden.
          </p>

          {recommendations.length === 0 ? (
            <p className="text-sm text-moss text-center py-6 bg-linen/70 rounded-2xl">
              Try changing one answer to see more plant options.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {recommendations.map(({ plant, reason }) => (
                <QuizPlantCard
                  key={plant.id}
                  plant={plant}
                  reason={reason}
                  onSelect={onSelectPlant}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
