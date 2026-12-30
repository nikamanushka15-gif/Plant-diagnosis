import { useState } from 'react'
import { Eye, EyeOff, Sprout, Leaf, CheckCircle2, KeyRound } from 'lucide-react'
import { client } from './supabaseClient'

function clearRecoveryUrl() {
  if (typeof window === 'undefined') return
  if (window.location.hash || window.location.search) {
    window.history.replaceState({}, document.title, window.location.pathname)
  }
}

export default function ResetPassword({ resetToken = '', onDone, onCancel }) {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [updated, setUpdated] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please enter the same password twice.')
      return
    }

    if (!resetToken) {
      setErrorMsg(
        'Missing or expired reset token. Please go back to Login and request a new password reset link.'
      )
      return
    }

    setLoading(true)
    try {
      // Neon Auth (Better Auth) requires its native resetPassword endpoint
      // because SupabaseAuthAdapter.updateUser does not allow password updates.
      const betterAuth = client.auth.getBetterAuthInstance?.()
      if (!betterAuth || typeof betterAuth.resetPassword !== 'function') {
        setErrorMsg(
          'Password reset is not available in this auth client version. Please request a new reset link.'
        )
        setLoading(false)
        return
      }

      const { error } = await betterAuth.resetPassword({
        newPassword,
        token: resetToken,
      })

      if (error) {
        setErrorMsg(
          error.message || 'Could not update password. Please request a new reset link.'
        )
      } else {
        clearRecoveryUrl()
        setNewPassword('')
        setConfirmPassword('')
        setUpdated(true)
      }
    } catch (err) {
      console.error(err)
      setErrorMsg('Network or server error. Please try again.')
    }
    setLoading(false)
  }

  const handleCancel = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      await client.auth.signOut()
    } catch (err) {
      console.error(err)
    }
    clearRecoveryUrl()
    setLoading(false)
    onCancel?.()
  }

  return (
    <div className="min-h-screen bg-linen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-[22px] overflow-hidden garden-card shadow-[0_14px_38px_rgba(24,63,50,0.09)]">
        {/* Botanical Header */}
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
          {updated ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-sage text-forest border border-sage-strong flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-normal text-forest">
                  Password Updated
                </h2>
                <p className="text-sm text-moss mt-1.5">
                  Your new password is saved. You can now log in with it.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full min-h-[46px] bg-forest text-white font-semibold py-2.5 rounded-2xl hover:bg-forest-dark active:scale-[0.99] transition shadow-sm"
              >
                Back to Login
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="text-center mb-1">
                  <div className="w-11 h-11 rounded-full bg-sage/80 text-forest border border-sage-strong flex items-center justify-center mx-auto mb-2">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-2xl font-normal text-forest">
                    Set New Password
                  </h2>
                  <p className="text-xs text-moss mt-1">
                    Choose a new password with at least 6 characters.
                  </p>
                </div>

                <div>
                  <label
                    className="block text-xs font-semibold text-moss mb-1"
                    htmlFor="reset-new-password"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={6}
                      className="w-full min-h-[46px] px-3.5 py-2.5 pr-11 bg-linen/60 border border-border-soft rounded-2xl text-bark placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-leaf/40 focus:border-leaf"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-full px-3.5 flex items-center text-moss hover:text-forest"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-xs font-semibold text-moss mb-1"
                    htmlFor="reset-confirm-password"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={6}
                      className="w-full min-h-[46px] px-3.5 py-2.5 pr-11 bg-linen/60 border border-border-soft rounded-2xl text-bark placeholder:text-moss/60 focus:outline-none focus:ring-2 focus:ring-leaf/40 focus:border-leaf"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-full px-3.5 flex items-center text-moss hover:text-forest"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-terracotta bg-terracotta-soft border border-terracotta/25 rounded-2xl p-3 text-sm break-words">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] bg-forest text-white font-semibold py-2.5 rounded-2xl hover:bg-forest-dark active:scale-[0.99] disabled:opacity-60 transition shadow-sm"
                >
                  {loading ? 'Updating...' : 'Update Password'}
                </button>
              </form>

              <p className="text-sm text-center text-moss mt-5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCancel}
                  className="text-leaf font-semibold underline hover:text-forest disabled:opacity-50"
                >
                  Cancel &amp; Back to Login
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
