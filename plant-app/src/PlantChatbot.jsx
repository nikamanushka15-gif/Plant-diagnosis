import { useState, useEffect, useRef } from 'react'
import {
  Send,
  Sprout,
  Loader2,
  AlertCircle,
  Mic,
  MicOff,
  RotateCcw,
  MessageSquareText,
} from 'lucide-react'
import { supabase } from './supabaseClient'
import { getEdgeFunctionError } from './edgeFunctionUtils'
import { useVoiceSearch } from './useVoiceSearch'
import { getLocalDateString } from './useNotifications'

const DEFAULT_DAILY_LIMIT = 15
const MAX_MESSAGE_LEN = 500

const LANGUAGE_MODES = [
  { id: 'auto', label: 'Auto' },
  { id: 'mr', label: 'मराठी' },
  { id: 'en', label: 'English' },
]

const STARTER_PROMPTS = [
  'Why are my rose leaves turning yellow?',
  'pane pivli ka padtat?',
  'तुळशीला पाणी किती घालावे?',
  'Best low-light indoor plants?',
]

// Safely render **bold** spans without dangerouslySetInnerHTML
function renderFormattedLine(line) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

function MessageText({ text }) {
  const lines = String(text || '').split('\n')
  return (
    <div className="space-y-1 text-sm leading-relaxed break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (!trimmed) return <div key={i} className="h-1" />
        return <p key={i}>{renderFormattedLine(line)}</p>
      })}
    </div>
  )
}

export default function PlantChatbot({ user, preferredLanguage }) {
  const [languageMode, setLanguageMode] = useState(
    preferredLanguage === 'mr' || preferredLanguage === 'en'
      ? preferredLanguage
      : 'auto'
  )
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! Ask me anything about home gardening, watering, soil, sunlight, or plant problems — in English, Marathi, or Marathi typed in English letters.',
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [quota, setQuota] = useState({ remaining: null, limit: DEFAULT_DAILY_LIMIT })
  const endRef = useRef(null)
  const msgIdRef = useRef(1)

  const makeId = (prefix) => {
    msgIdRef.current += 1
    return `${prefix}-${msgIdRef.current}`
  }

  // Read-only initial fetch of today's used quota (optional; fails gracefully before SQL is run)
  useEffect(() => {
    let active = true
    const loadQuota = async () => {
      const today = getLocalDateString()
      const { data, error } = await supabase
        .from('chat_usage')
        .select('message_count')
        .eq('user_id', user.id)
        .eq('usage_date', today)
        .maybeSingle()

      if (!active || error) return
      const used = Number(data?.message_count || 0)
      setQuota((prev) => ({
        ...prev,
        remaining: Math.max(0, prev.limit - used),
      }))
    }
    loadQuota()
    return () => {
      active = false
    }
  }, [user.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const sendMessage = async (rawText) => {
    const text = String(rawText ?? input).trim()
    if (!text || sending) return
    if (text.length > MAX_MESSAGE_LEN) {
      setErrorMsg(`Please keep your question under ${MAX_MESSAGE_LEN} characters.`)
      return
    }

    const userMsg = { id: makeId('u'), role: 'user', text }
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }))

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setErrorMsg('')
    setSending(true)

    try {
      const { data, error } = await supabase.functions.invoke('plant-chat', {
        body: {
          message: text,
          languageMode,
          history: historyPayload,
        },
      })

      if (error) {
        const msg = await getEdgeFunctionError(
          error,
          'Could not get a reply. Please try again.'
        )
        throw new Error(msg)
      }

      if (typeof data?.remaining === 'number' && typeof data?.limit === 'number') {
        setQuota({ remaining: data.remaining, limit: data.limit })
      }

      if (!data?.reply) {
        throw new Error('No reply received. Please try rephrasing your question.')
      }

      setMessages((prev) => [
        ...prev,
        {
          id: makeId('a'),
          role: 'assistant',
          text: data.reply,
        },
      ])
    } catch (err) {
      console.error('plant-chat invoke error:', err)
      setErrorMsg(err?.message || 'Could not reach Plant Assistant.')
    }

    setSending(false)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  const handleClear = () => {
    setErrorMsg('')
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Fresh chat started! Ask me a plant or gardening question in Marathi or English.',
      },
    ])
  }

  const voice = useVoiceSearch({
    lang: 'mr-IN',
    onResult: (spokenText) => {
      setInput(spokenText)
    },
  })

  const limitReached = quota.remaining === 0

  return (
    <div className="garden-card rounded-[20px] p-5 sm:p-7 w-full flex flex-col max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-soft">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sage text-forest flex items-center justify-center shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
              Plant Assistant
            </h2>
            <p className="text-xs sm:text-sm text-moss mt-0.5">
              Ask plant care questions in Marathi or English
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-moss bg-linen border border-border-soft px-3 py-1 rounded-full hover:text-forest transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New chat
        </button>
      </div>

      {/* Language Toggle + Daily Quota Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 py-3">
        <div
          role="group"
          aria-label="Reply language"
          className="inline-flex bg-linen border border-border-soft rounded-full p-1 gap-0.5"
        >
          {LANGUAGE_MODES.map((m) => {
            const active = languageMode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setLanguageMode(m.id)}
                className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold transition ${
                  active
                    ? 'bg-forest text-white shadow-sm'
                    : 'text-moss hover:text-forest'
                }`}
              >
                {m.label}
              </button>
            )
          })}
        </div>

        <span
          className={`text-xs font-semibold px-3 py-1 rounded-full border ${
            limitReached
              ? 'bg-terracotta-soft text-terracotta border-terracotta/25'
              : 'bg-sage/80 text-forest border-sage-strong'
          }`}
        >
          {quota.remaining === null
            ? `${quota.limit} questions / day`
            : `${quota.remaining} / ${quota.limit} left today`}
        </span>
      </div>

      {/* Messages Area */}
      <div className="space-y-3 max-h-[420px] min-h-[240px] overflow-y-auto py-2 pr-1">
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] bg-forest text-white rounded-2xl rounded-tr-sm px-4 py-2.5 shadow-sm">
                <MessageText text={m.text} />
              </div>
            </div>
          ) : (
            <div key={m.id} className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sage text-forest flex items-center justify-center shrink-0 mt-0.5">
                <Sprout className="w-4 h-4" />
              </div>
              <div className="max-w-[85%] bg-linen border border-border-soft text-bark rounded-2xl rounded-tl-sm px-4 py-2.5">
                <MessageText text={m.text} />
              </div>
            </div>
          )
        )}

        {sending && (
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sage text-forest flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <div className="bg-linen border border-border-soft text-moss rounded-2xl rounded-tl-sm px-4 py-2.5 inline-flex items-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-leaf" />
              Thinking...
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Starter Prompt Chips */}
      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-1.5 pt-2 pb-3">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending || limitReached}
              onClick={() => sendMessage(prompt)}
              className="text-xs font-medium bg-sage/65 text-forest border border-sage-strong px-3 py-1.5 rounded-full hover:bg-sage disabled:opacity-50 transition"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {voice.listening && (
        <p className="mb-2 text-xs font-semibold text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-xl px-3 py-2 flex items-center gap-2">
          <Mic className="w-3.5 h-3.5 shrink-0 animate-pulse" />
          Listening in Marathi... Speak your question.
        </p>
      )}

      {voice.voiceError && (
        <p className="mb-2 text-xs text-[#7d5526] bg-gold-soft border border-gold/30 rounded-[12px] px-3 py-2">
          {voice.voiceError}
        </p>
      )}

      {errorMsg && (
        <div className="mb-2 flex items-start gap-2 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-2xl p-3 text-xs sm:text-sm break-words">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="pt-3 border-t border-border-soft flex gap-2">
        <input
          type="text"
          maxLength={MAX_MESSAGE_LEN}
          disabled={sending || limitReached}
          placeholder={
            limitReached
              ? 'Daily limit reached — come back tomorrow'
              : 'Ask about your plant...'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 min-w-0 min-h-[46px] px-4 py-2.5 bg-linen/70 border border-border-soft rounded-full text-sm text-bark placeholder:text-moss/65 focus:outline-none focus:ring-2 focus:ring-leaf/40 disabled:opacity-60"
        />

        {voice.supported && (
          <button
            type="button"
            onClick={voice.toggle}
            disabled={sending || limitReached}
            aria-label={voice.listening ? 'Stop voice input' : 'Ask in Marathi by voice'}
            title="Marathi voice input (mr-IN)"
            className={`shrink-0 w-[46px] h-[46px] rounded-full flex items-center justify-center border transition disabled:opacity-50 ${
              voice.listening
                ? 'bg-terracotta text-white border-terracotta animate-pulse'
                : 'bg-sage text-forest border-sage-strong hover:bg-sage-strong/80'
            }`}
          >
            {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}

        <button
          type="submit"
          disabled={sending || limitReached || !input.trim()}
          aria-label="Send message"
          className="shrink-0 w-[46px] h-[46px] rounded-full bg-forest text-white flex items-center justify-center hover:bg-forest-dark disabled:opacity-45 transition shadow-sm"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      <p className="text-[11px] text-moss/80 text-center mt-2.5">
        Plant questions only · Avoid sharing personal info (address or phone number).
      </p>
    </div>
  )
}
