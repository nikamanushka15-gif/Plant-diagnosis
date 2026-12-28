export const plantAliases = {
  // Romanized Marathi & Hindi common names
  tulsi: 'basil',
  tulas: 'basil',
  gulab: 'rose',
  mogra: 'jasmine',
  chameli: 'jasmine',
  ganpati: 'money plant',
  paisa: 'money plant',
  neem: 'neem',
  kadulimb: 'neem',
  aloe: 'aloe vera',
  korphad: 'aloe vera',
  kadhipatta: 'curry leaf',
  kadi: 'curry leaf',
  pudina: 'mint',
  dhaniya: 'coriander',
  kothimbir: 'coriander',
  hibiscus: 'hibiscus',
  jaswand: 'hibiscus',
  bel: 'bael',
  ashoka: 'ashoka tree',
  ashok: 'ashoka tree',
  champa: 'plumeria',
  chapha: 'plumeria',
  banana: 'banana',
  kela: 'banana',
  keli: 'banana',
  aam: 'mango',
  amba: 'mango',
  zendu: 'marigold',
  genda: 'marigold',
  sadafuli: 'periwinkle',
  limbu: 'lemon',
  peru: 'guava',
  mirchi: 'pepper',
  tamatar: 'tomato',

  // Devanagari Marathi common names
  तुळस: 'basil',
  तुलसी: 'basil',
  गुलाब: 'rose',
  मोगरा: 'jasmine',
  चमेली: 'jasmine',
  जास्वंद: 'hibiscus',
  पुदिना: 'mint',
  कोरफड: 'aloe vera',
  कढीपत्ता: 'curry leaf',
  कोथिंबीर: 'coriander',
  धने: 'coriander',
  कडुलिंब: 'neem',
  चाफा: 'plumeria',
  केळ: 'banana',
  केळी: 'banana',
  आंबा: 'mango',
  बेल: 'bael',
  अशोक: 'ashoka tree',
  झेंडू: 'marigold',
  सदाफुली: 'periwinkle',
  लिंबू: 'lemon',
  पेरू: 'guava',
  मिरची: 'pepper',
  टोमॅटो: 'tomato',
  'मनी प्लांट': 'money plant',
}

export function resolveSearchTerm(query) {
  const cleaned = query.trim().toLowerCase()
  if (!cleaned) return ''

  // 1. Exact alias match
  if (plantAliases[cleaned]) return plantAliases[cleaned]

  // 2. Match multi-word or single-word alias inside a longer phrase (e.g. "lal gulab", "tulsi plant")
  const keys = Object.keys(plantAliases).sort((a, b) => b.length - a.length)
  for (const key of keys) {
    if (cleaned.includes(key)) {
      return plantAliases[key]
    }
  }

  return query.trim()
}
