export const HEALTH_STATUS_OPTIONS = [
  {
    value: 'sick',
    label: 'Sick',
    pill: 'bg-terracotta-soft text-terracotta border-terracotta/30',
    activeBtn: 'bg-terracotta text-white border-terracotta shadow-sm',
    dot: 'bg-terracotta',
  },
  {
    value: 'recovering',
    label: 'Recovering',
    pill: 'bg-amber-soft text-[#8a5514] border-amber-warm/30',
    activeBtn: 'bg-amber-warm text-white border-amber-warm shadow-sm',
    dot: 'bg-amber-warm',
  },
  {
    value: 'healthy',
    label: 'Healthy',
    pill: 'bg-sage text-forest border-sage-strong',
    activeBtn: 'bg-forest text-white border-forest shadow-sm',
    dot: 'bg-leaf',
  },
]

export function getHealthStatusMeta(value) {
  return HEALTH_STATUS_OPTIONS.find((opt) => opt.value === value) || null
}

export function buildTreatmentSummary(diseaseSuggestion) {
  const treatment = diseaseSuggestion?.details?.treatment
  if (!treatment) return ''
  const parts = []
  if (Array.isArray(treatment.biological) && treatment.biological.length > 0) {
    parts.push(`Biological: ${treatment.biological.join(', ')}`)
  }
  if (Array.isArray(treatment.chemical) && treatment.chemical.length > 0) {
    parts.push(`Chemical: ${treatment.chemical.join(', ')}`)
  }
  if (Array.isArray(treatment.prevention) && treatment.prevention.length > 0) {
    parts.push(`Prevention: ${treatment.prevention.join(', ')}`)
  }
  return parts.join('\n')
}
