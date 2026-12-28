// Set VITE_WHATSAPP_NUMBER in .env (country code + 10-digit number, no + or spaces)
// e.g. 919876543210
const RAW_SPECIALIST_NUMBER =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WHATSAPP_NUMBER) ||
  '91738736069'

export function getWhatsAppConfig() {
  const digits = String(RAW_SPECIALIST_NUMBER).replace(/\D/g, '')
  const isValidIndian = digits.startsWith('91') && digits.length === 12
  const isValidIntl = !digits.startsWith('91') && digits.length >= 11 && digits.length <= 15
  const isValid = isValidIndian || isValidIntl
  return { digits, isValid }
}

export function buildWhatsAppUrl(customMessage) {
  const { digits } = getWhatsAppConfig()
  const message =
    customMessage ||
    "Hi, I'd like to consult a plant specialist about a problem with my plant. Can you help?"
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export function buildScanMessage(lastScan) {
  if (!lastScan?.plantName && !lastScan?.issueName) return null
  const parts = ['Hi, I scanned my plant in the My Garden app and would like expert advice.']
  if (lastScan.plantName) {
    const conf =
      typeof lastScan.confidence === 'number'
        ? ` (${lastScan.confidence.toFixed(1)}% match)`
        : ''
    parts.push(`Plant: ${lastScan.plantName}${conf}`)
  }
  if (lastScan.issueName) {
    parts.push(`Possible problem: ${lastScan.issueName}`)
  } else {
    parts.push('Scan status: No major issue detected')
  }
  if (lastScan.scanDate) {
    parts.push(`Scan date: ${lastScan.scanDate}`)
  }
  parts.push('Can you guide me on the best care or treatment?')
  return parts.join('\n')
}
