import { useState } from 'react'
import { Eye, EyeOff, Sprout, Leaf } from 'lucide-react'
import { supabase } from './supabaseClient'

export default function Login({ onLogin }) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const handleToggleMode = () => {
    setIsSignUp((prev) => !prev)
    setErrorMsg('')
    setInfoMsg('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      if (isSignUp) {
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.')
          setLoading(false)
          return
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })
        if (error) {
          setErrorMsg(error.message)
        } else if (data?.session && data?.user) {
          onLogin(data.user)
        } else {
          // Email confirmation is enabled in Supabase
          setInfoMsg(
            'Account created! Please check your email, click the confirmation link, and then log in.'
          )
          setIsSignUp(false)
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) setErrorMsg(error.message)
        else if (data?.user) onLogin(data.user)
      }
    } catch (err) {
      console.error(err)
      setErrorMsg('Network or server error. Please try again.')
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-linen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-[22px] overflow-hidden garden-card shadow-[0_14px_38px_rgba(24,63,50,0.09)]">
        {/* Botanical Welcome Header */}
        <div className="relative overflow-hidden bg-forest px-6 py-9 text-center text-white border-b-2 border-gold/60">
          <svg
            aria-hidden="true"
            viewBox="0 0 180 180"
            className="pointer-events-none absolute -right-10 -top-8 w-40 h-40 text-white/[0.06]"
            fill="currentColor"
          >
            <path d="M90 10C48 36 25 86 38 140c55 14 104-9 132-50C170 40 130 18 90 10z" />
          </svg>
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-14 h-14 rounded-[18px] bg-white/12 border border-gold/45 flex items-center justify-center mb-3.5">
              <Sprout className="w-8 h-8 text-sage-strong" />
            </div>
            <h1 className="font-display text-3xl font-normal tracking-tight">My Garden</h1>
            <p className="text-sm text-sage-strong/90 mt-1 flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5 text-gold" />
              Your botanical home companion
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-7 bg-white">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <h2 className="font-display text-2xl font-normal text-forest text-center mb-1">
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </h2>

            <div>
              <label className="block text-xs font-semibold text-moss mb-1" htmlFor="auth-email">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 bg-linen/60 border border-border-soft rounded-2xl text-bark placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-leaf/40 focus:border-leaf"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-moss mb-1" htmlFor="auth-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={isSignUp ? 6 : undefined}
                  className="w-full min-h-[46px] px-3.5 py-2.5 pr-11 bg-linen/60 border border-border-soft rounded-2xl text-bark placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-leaf/40 focus:border-leaf"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-full px-3.5 flex items-center text-moss hover:text-forest"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-2xl p-3 text-sm break-words">
                {errorMsg}
              </p>
            )}

            {infoMsg && (
              <p className="text-forest bg-sage border border-sage-strong rounded-2xl p-3 text-sm break-words">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] bg-forest text-white font-semibold py-2.5 rounded-2xl hover:bg-forest-dark active:scale-[0.99] disabled:opacity-60 transition shadow-sm"
            >
              {loading ? 'Please wait...' : isSignUp ? 'Sign Up' : 'Login'}
            </button>
          </form>

          <p className="text-sm text-center text-moss mt-5">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              disabled={loading}
              className="text-leaf font-semibold underline hover:text-forest disabled:opacity-50"
              onClick={handleToggleMode}
            >
              {isSignUp ? 'Login' : 'Sign Up'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
