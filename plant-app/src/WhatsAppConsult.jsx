import { MessageCircle, AlertTriangle } from 'lucide-react'
import { getWhatsAppConfig, buildWhatsAppUrl, buildScanMessage } from './whatsappUtils'

export default function WhatsAppConsult({ lastScan }) {
  const { digits, isValid } = getWhatsAppConfig()
  const whatsappUrl = buildWhatsAppUrl(buildScanMessage(lastScan))

  return (
    <div className="relative overflow-hidden rounded-[20px] bg-forest text-white p-6 w-full text-center shadow-[0_8px_24px_rgba(24,63,50,0.14)] border border-forest-dark">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gold/65" />
      <svg
        aria-hidden="true"
        viewBox="0 0 160 160"
        className="pointer-events-none absolute -left-8 -bottom-8 w-36 h-36 text-white/[0.06]"
        fill="currentColor"
      >
        <path d="M80 10C40 34 20 80 32 130c50 12 96-8 120-45C152 38 118 18 80 10z" />
      </svg>

      <div className="relative z-10">
        <div className="w-12 h-12 rounded-[16px] bg-white/12 border border-gold/40 text-sage-strong flex items-center justify-center mx-auto mb-3">
          <MessageCircle className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-normal mb-1">
          Talk to a Plant Specialist
        </h2>
        <p className="text-sm text-sage-strong/90 mb-5 max-w-sm mx-auto">
          Get quick, free advice about your plant on WhatsApp.
        </p>

        {lastScan?.plantName && (
          <div className="mb-4 text-left bg-white/12 border border-white/20 rounded-2xl p-3 text-xs sm:text-sm text-white">
            <p className="font-semibold text-white">Your latest scan will be included:</p>
            <p className="mt-0.5 text-white/90 break-words">
              {lastScan.plantName}
              {lastScan.issueName ? ` — ${lastScan.issueName}` : ''}
            </p>
          </div>
        )}

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[46px] bg-[#25D366] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#1fb858] active:scale-[0.98] transition shadow-md"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 004.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.75 14.14c-.24.68-1.4 1.3-1.93 1.38-.5.08-1.13.11-1.82-.12-.42-.14-.96-.32-1.65-.62-2.9-1.25-4.79-4.16-4.93-4.35-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.02-2.41.27-.29.58-.37.78-.37.19 0 .39 0 .56.01.18.01.42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.29-.13.57.17.28.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.32 1.44.28.14.44.12.6-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.66.78 1.94.92.28.14.47.21.54.33.07.12.07.68-.17 1.36z" />
          </svg>
          Chat on WhatsApp
        </a>

        {!isValid && (
          <div className="mt-4 flex items-start gap-2 text-left bg-gold-soft text-[#6e4a1f] rounded-[14px] p-3 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-gold" />
            <p>
              The current number (<code className="font-mono">{digits || 'empty'}</code>) looks incomplete.
              For India, set <code className="font-mono">VITE_WHATSAPP_NUMBER</code> with{' '}
              <code className="font-mono">91</code> + your full 10-digit number (12 digits total).
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export function FloatingWhatsAppButton({ lastScan }) {
  const whatsappUrl = buildWhatsAppUrl(buildScanMessage(lastScan))

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp with a plant specialist"
      title="Chat on WhatsApp"
      className="fixed right-4 bottom-[84px] md:bottom-6 z-40 flex items-center justify-center gap-2 bg-[#16a34a] text-white font-semibold w-12 h-12 md:w-auto md:px-4 rounded-full shadow-[0_6px_18px_rgba(22,163,74,0.38)] hover:bg-[#15803d] active:scale-95 transition"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="23"
        height="23"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 004.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.75 14.14c-.24.68-1.4 1.3-1.93 1.38-.5.08-1.13.11-1.82-.12-.42-.14-.96-.32-1.65-.62-2.9-1.25-4.79-4.16-4.93-4.35-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.02-2.41.27-.29.58-.37.78-.37.19 0 .39 0 .56.01.18.01.42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.29-.13.57.17.28.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.32 1.44.28.14.44.12.6-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.66.78 1.94.92.28.14.47.21.54.33.07.12.07.68-.17 1.36z" />
      </svg>
      <span className="text-sm hidden md:inline">WhatsApp Help</span>
    </a>
  )
}
