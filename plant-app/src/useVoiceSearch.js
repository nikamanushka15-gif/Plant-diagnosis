import { useState, useRef, useEffect, useCallback } from 'react'

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

/**
 * Browser Web Speech API hook configured for Marathi (`mr-IN`).
 * Free and built into supported browsers; reports `supported: false` otherwise.
 */
export function useVoiceSearch({ lang = 'mr-IN', onResult } = {}) {
  const supported = Boolean(getSpeechRecognitionCtor())
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const recognitionRef = useRef(null)
  const onResultRef = useRef(onResult)

  useEffect(() => {
    onResultRef.current = onResult
  }, [onResult])

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop()
    } catch {
      // Already stopped
    }
    setListening(false)
  }, [])

  const start = useCallback(() => {
    const SpeechRecognition = getSpeechRecognitionCtor()
    if (!SpeechRecognition) return

    setVoiceError('')
    try {
      recognitionRef.current?.abort()
    } catch {
      // Ignore abort errors
    }

    const recognition = new SpeechRecognition()
    recognition.lang = lang
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.continuous = false

    recognition.onstart = () => {
      setListening(true)
      setVoiceError('')
    }

    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || ''
      if (transcript) {
        onResultRef.current?.(transcript)
      }
    }

    recognition.onerror = (event) => {
      const code = event?.error
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError('Microphone access denied. Please allow mic permission.')
      } else if (code === 'no-speech') {
        setVoiceError('No speech heard. Tap the mic and say a plant name.')
      } else if (code === 'network') {
        setVoiceError('Voice recognition needs an internet connection.')
      } else if (code !== 'aborted') {
        setVoiceError('Could not recognize voice. Please try again.')
      }
      setListening(false)
    }

    recognition.onend = () => {
      setListening(false)
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      setVoiceError('Could not start microphone. Please try again.')
      setListening(false)
    }
  }, [lang])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [])

  return { supported, listening, voiceError, toggle, stop, clearError: () => setVoiceError('') }
}
