import { INDIAN_PLANTS } from './data/indianPlants.js'

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const ZONE_KEYWORDS = {
  coastal: [
    'mumbai', 'thane', 'navi mumbai', 'kalyan', 'konkan', 'ratnagiri',
    'alibaug', 'goa', 'panaji', 'margao', 'chennai', 'kochi', 'ernakulam',
    'mangalore', 'mangaluru', 'udupi', 'karwar', 'surat', 'visakhapatnam',
    'kolkata', 'puri', 'bhubaneswar', 'thiruvananthapuram',
  ],
  hill: [
    'shimla', 'manali', 'ooty', 'kodaikanal', 'mahabaleshwar', 'panchgani',
    'lonavala', 'dehradun', 'nainital', 'darjeeling', 'mussoorie',
    'munnar', 'coorg', 'madikeri', 'shillong', 'gangtok', 'srinagar',
  ],
  north: [
    'delhi', 'new delhi', 'noida', 'gurgaon', 'gurugram', 'faridabad',
    'jaipur', 'jodhpur', 'udaipur', 'ahmedabad', 'vadodara', 'rajkot',
    'lucknow', 'kanpur', 'chandigarh', 'amritsar', 'ludhiana', 'patna',
    'varanasi', 'agra', 'bhopal', 'indore', 'gwalior',
  ],
  deccan: [
    'pune', 'nashik', 'nagpur', 'aurangabad', 'sambhajinagar', 'solapur',
    'kolhapur', 'satara', 'sangli', 'amravati', 'akola', 'hyderabad',
    'bengaluru', 'bangalore', 'mysuru', 'mysore', 'belagavi', 'hubballi',
  ],
}

export function getClimateZone(city) {
  const lower = String(city || '').trim().toLowerCase()
  if (!lower) return { id: 'general', label: 'India (General)' }

  for (const [zoneId, cities] of Object.entries(ZONE_KEYWORDS)) {
    if (cities.some((c) => lower.includes(c))) {
      const labels = {
        coastal: 'Coastal & Humid',
        hill: 'Hill & Cool',
        north: 'North & West Plains',
        deccan: 'Deccan & Plateau',
      }
      return { id: zoneId, label: labels[zoneId] }
    }
  }
  return { id: 'general', label: `${String(city).trim()} (General)` }
}

const SEASON_PLANT_IDS = {
  cool: [
    'local-coriander',
    'local-spinach',
    'local-fenugreek',
    'local-tomato',
    'local-marigold',
    'local-chrysanthemum',
    'local-rose',
    'local-mint',
    'local-snake-plant',
    'local-jade-plant',
  ],
  spring: [
    'local-mogra',
    'local-tulsi',
    'local-hibiscus',
    'local-bougainvillea',
    'local-champa',
    'local-chilli',
    'local-brinjal',
    'local-okra',
    'local-lemongrass',
    'local-aloe-vera',
  ],
  summer: [
    'local-periwinkle',
    'local-bougainvillea',
    'local-hibiscus',
    'local-mogra',
    'local-okra',
    'local-aloe-vera',
    'local-snake-plant',
    'local-zz-plant',
    'local-jade-plant',
    'local-champa',
  ],
  monsoon: [
    'local-tulsi',
    'local-curry-leaf',
    'local-lemongrass',
    'local-aparajita',
    'local-tuberose',
    'local-money-plant',
    'local-areca-palm',
    'local-spider-plant',
    'local-guava',
    'local-lemon',
    'local-giloy',
    'local-brahmi',
  ],
  autumn: [
    'local-parijat',
    'local-chrysanthemum',
    'local-marigold',
    'local-rose',
    'local-coriander',
    'local-spinach',
    'local-fenugreek',
    'local-tomato',
    'local-aboli',
    'local-ixora',
  ],
}

export function getSeasonGuide(monthNumber = new Date().getMonth() + 1, city = '') {
  const m = Math.max(1, Math.min(12, Math.floor(Number(monthNumber) || 1)))
  const zone = getClimateZone(city)

  let seasonKey = 'spring'
  let seasonLabel = 'Spring'
  let tip = 'Ideal time to refresh potting soil and sow warm-weather herbs and flowers.'

  if (m === 12 || m === 1) {
    seasonKey = 'cool'
    seasonLabel = 'Winter'
    tip =
      zone.id === 'coastal'
        ? 'Pleasant winter weather — ideal for leafy greens, tomatoes, roses, and marigolds.'
        : zone.id === 'hill'
        ? 'Very cool nights — focus on hardy indoor foliage, mums, and protect tender sprouts from frost.'
        : 'Best season for coriander, spinach, fenugreek, tomatoes, chrysanthemums, and roses.'
  } else if (m === 2 || m === 3) {
    seasonKey = 'spring'
    seasonLabel = 'Spring'
    tip =
      zone.id === 'hill'
        ? 'Slow warming — great for starting herbs, roses, and moving sun-lovers outdoors.'
        : 'Prune mogra and hibiscus now, add compost, and sow okra, chilli, and brinjal.'
  } else if (m === 4 || m === 5) {
    seasonKey = 'summer'
    seasonLabel = 'Summer'
    tip =
      zone.id === 'coastal'
        ? 'Hot and humid — stick to heat-loving blooms, succulents, and water early mornings.'
        : zone.id === 'hill'
        ? 'Lovely mild summer — wonderful time for vegetables, flowers, and hanging herbs.'
        : 'Peak heat — choose tough plants like periwinkle, bougainvillea, and snake plant; mulch pots.'
  } else if (m >= 6 && m <= 9) {
    seasonKey = 'monsoon'
    seasonLabel = 'Monsoon'
    tip =
      zone.id === 'coastal'
        ? 'Heavy rains — ensure extra drainage holes and avoid overwatering indoor foliage.'
        : 'Best season for planting perennials, creepers (aparajita, giloy), cuttings, and fruit saplings.'
  } else {
    seasonKey = 'autumn'
    seasonLabel = 'Post-Monsoon'
    tip =
      'Soil is moist and temperatures cool — perfect for winter flowers, coriander, spinach, and roses.'
  }

  // Slight zone-specific adjustment (e.g. cool hill summer fits winter veggies well!)
  let idList = SEASON_PLANT_IDS[seasonKey]
  if (zone.id === 'hill' && (m === 4 || m === 5)) {
    idList = SEASON_PLANT_IDS.cool
  }

  const plants = idList
    .map((id) => INDIAN_PLANTS.find((p) => p.id === id))
    .filter(Boolean)

  return {
    month: m,
    monthName: MONTHS[m - 1],
    zone,
    seasonKey,
    seasonLabel,
    tip,
    plants,
  }
}
