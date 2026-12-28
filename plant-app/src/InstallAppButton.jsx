import { useState, useEffect } from 'react'
import { Download, Smartphone } from 'lucide-react'

function isStandaloneMode() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !isStandaloneMode()
}

export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [installed, setInstalled] = useState(() => isStandaloneMode())

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  if (installed) return null

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setInstalled(true)
    }
    setDeferredPrompt(null)
  }

  if (deferredPrompt) {
    return (
      <div className="garden-card rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-sage text-forest flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-bark">Install My Garden</p>
            <p className="text-xs text-moss truncate">
              Add to your home screen for quick access
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstall}
          className="shrink-0 min-h-[40px] bg-forest text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-forest-dark transition"
        >
          Install
        </button>
      </div>
    )
  }

  if (isIosSafari()) {
    return (
      <div className="garden-card rounded-2xl p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-sage text-forest flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div>
          <p className="font-semibold text-sm text-bark">Install on iPhone / iPad</p>
          <p className="text-xs text-moss mt-0.5">
            Tap Share in Safari, then choose <strong>Add to Home Screen</strong>.
          </p>
        </div>
      </div>
    )
  }

  return null
}
