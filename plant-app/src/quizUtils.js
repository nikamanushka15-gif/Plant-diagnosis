import { INDIAN_PLANTS } from './data/indianPlants.js'

export const QUIZ_STEPS = [
  {
    id: 'space',
    question: 'Where will you keep the plant?',
    options: [
      { value: 'indoor', label: 'Indoor', hint: 'Room, desk, or living area' },
      { value: 'balcony', label: 'Balcony', hint: 'Pots, grills, or window ledge' },
      { value: 'terrace', label: 'Terrace / Backyard', hint: 'Open sky & larger containers' },
    ],
  },
  {
    id: 'sunlight',
    question: 'How much sunlight does the spot get?',
    options: [
      { value: 'low', label: 'Low light', hint: 'Mostly shade all day' },
      { value: 'partial', label: 'Bright indirect / Morning sun', hint: '2–4 hours of soft light' },
      { value: 'full', label: 'Full sun', hint: '5+ hours of direct sunlight' },
    ],
  },
  {
    id: 'time',
    question: 'How much time can you give?',
    options: [
      { value: 'low', label: 'Very little', hint: 'Busy — minimal watering' },
      { value: 'moderate', label: 'A few minutes daily', hint: 'Balanced easy care' },
      { value: 'high', label: 'I love daily gardening', hint: 'Happy to water, prune & harvest' },
    ],
  },
]

function getPlantSunLevel(plant) {
  const s = plant.sunlight.toLowerCase()
  if (/low light/.test(s)) return 'low'
  if (/full sun|full scorching|6\+|6–8|6 hours/.test(s)) return 'full'
  return 'partial'
}

function getPlantEffortLevel(plant) {
  const w = plant.water.toLowerCase()
  if (/very low|low\b|2\s*[–-]\s*3\s*weeks|10\s*[–-]\s*14/.test(w)) return 'low'
  if (/high|regular|consistently moist|every day/.test(w)) return 'high'
  return 'moderate'
}

function getPlantSpaces(plant) {
  const cat = plant.category
  const id = plant.id

  if (cat === 'Indoor & Foliage') {
    return id === 'local-croton' || id === 'local-coleus'
      ? ['indoor', 'balcony']
      : ['indoor', 'balcony']
  }

  if (cat === 'Herbs & Medicinal') {
    if (['local-aloe-vera', 'local-ajwain', 'local-brahmi'].includes(id)) {
      return ['indoor', 'balcony', 'terrace']
    }
    if (['local-neem', 'local-bael', 'local-giloy'].includes(id)) {
      return ['terrace']
    }
    return ['balcony', 'terrace']
  }

  if (cat === 'Flowers') {
    if (['local-parijat', 'local-champa', 'local-bougainvillea'].includes(id)) {
      return ['terrace', 'balcony']
    }
    return ['balcony', 'terrace']
  }

  // Fruits & Vegetables
  if (['local-lemon', 'local-guava', 'local-mango', 'local-banana', 'local-pomegranate', 'local-papaya'].includes(id)) {
    return ['terrace']
  }
  return ['balcony', 'terrace']
}

/**
 * Recommends the top 6 Indian garden plants from the local 50-plant file.
 * Pure local scoring — zero API calls, zero database changes.
 */
export function recommendPlantsFromQuiz({ space, sunlight, time }) {
  return INDIAN_PLANTS.map((plant) => {
    const spaces = getPlantSpaces(plant)
    const sunLevel = getPlantSunLevel(plant)
    const effort = getPlantEffortLevel(plant)
    let score = 0
    const reasons = []

    // Space score (highest weight)
    if (spaces.includes(space)) {
      score += 45
      if (space === 'indoor' && plant.category === 'Indoor & Foliage') score += 10
      if (space === 'terrace' && plant.category === 'Fruits & Vegetables') score += 5
      reasons.push(
        space === 'indoor'
          ? 'Suits indoors'
          : space === 'balcony'
          ? 'Great for balconies'
          : 'Thrives on terraces'
      )
    }

    // Sunlight score
    if (sunLevel === sunlight) {
      score += 35
      reasons.push(
        sunlight === 'low'
          ? 'Handles low light'
          : sunlight === 'partial'
          ? 'Loves bright soft light'
          : 'Loves full sun'
      )
    } else if (
      (sunlight === 'partial' && (sunLevel === 'low' || sunLevel === 'full')) ||
      (sunlight === 'full' && sunLevel === 'partial') ||
      (sunlight === 'low' && sunLevel === 'partial')
    ) {
      score += 12
    }

    // Effort / time score
    if (effort === time) {
      score += 25
      reasons.push(
        time === 'low'
          ? 'Low maintenance'
          : time === 'moderate'
          ? 'Easy daily care'
          : 'Rewarding to tend'
      )
    } else if (
      (time === 'high' && effort === 'moderate') ||
      (time === 'moderate' && effort === 'low') ||
      (time === 'high' && effort === 'low')
    ) {
      score += 14
    } else if (time === 'low' && effort === 'high') {
      score -= 15
    }

    return {
      plant,
      score,
      reason: reasons.slice(0, 2).join(' · ') || plant.category,
    }
  })
    .filter((entry) => entry.score > 20)
    .sort((a, b) => b.score - a.score || a.plant.englishName.localeCompare(b.plant.englishName))
    .slice(0, 6)
}
