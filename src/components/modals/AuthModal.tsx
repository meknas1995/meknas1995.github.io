import { AnimatePresence, motion } from 'framer-motion'
import { Cloud, LogOut, X } from 'lucide-react'
import { useState } from 'react'
import { friendlyAuthError, useAuth } from '../../store/auth'
import { useUi } from '../../store/ui'
import { LogoMark } from '../common/Logo'

const inputCls =
  'w-full rounded-xl border border-line bg-ink px-4 py-3 text-[15px] text-cream placeholder:text-fog/70 outline-none transition focus:border-cobalt-bright'

export function AuthModal() {
  const open = useUi((s) => s.authOpen)
  const setOpen = useUi((s) => s.setAuthOpen)
  const toast = useUi((s) => s.toast)
  const { user, busy, signIn, register, logout } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    setPassword('')
    setOpen(false)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      if (mode === 'register') {
        await register(name, email, password)
        toast('Welcome to VIBEIFY — your library now syncs to the cloud')
      } else {
        await signIn(email, password)
        toast('Welcome back — library synced')
      }
      close()
    } catch (err) {
      setError(friendlyAuthError(err))
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-end bg-black/70 backdrop-blur-sm sm:place-items-center"
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-label={user ? 'Your account' : mode === 'login' ? 'Log in' : 'Create account'}
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="max-h-[86dvh] w-full max-w-md overflow-x-hidden overflow-y-auto rounded-t-3xl border border-line bg-panel px-7 py-6 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex-none p-0.5"><LogoMark /></span>
                <div>
                  <h3 className="font-display text-[22px] font-semibold leading-none text-cream">
                    {user ? 'Your account' : mode === 'login' ? 'Welcome back' : 'Join VIBEIFY'}
                  </h3>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-fog">
                    <Cloud size={13} className="text-cobalt-bright" />
                    {user
                      ? 'Library synced with Firebase'
                      : 'Sync liked songs & playlists everywhere'}
                  </p>
                </div>
              </div>
              <button className="icon-btn h-10 w-10" onClick={close} aria-label="Close">
                <X size={19} />
              </button>
            </div>

            {user ? (
              <div>
                <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-ink p-4">
                  <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-cobalt font-display text-[18px] font-bold text-cream">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold text-cream">
                      {user.displayName}
                    </span>
                    <span className="block truncate text-[13px] text-fog">{user.email}</span>
                  </span>
                </div>
                <button
                  className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full border border-line text-sm font-bold text-cream transition hover:border-cobalt-bright"
                  onClick={async () => {
                    await logout()
                    toast('Logged out — library stays on this device')
                    close()
                  }}
                >
                  <LogOut size={17} /> Log out
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-line bg-ink p-1" role="tablist">
                  {(['login', 'register'] as const).map((m) => (
                    <button
                      key={m}
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => {
                        setMode(m)
                        setError('')
                      }}
                      className={`min-h-[44px] rounded-full text-sm font-bold transition ${
                        mode === m ? 'bg-cobalt text-cream' : 'text-fog hover:text-cream'
                      }`}
                    >
                      {m === 'login' ? 'Log in' : 'Sign up'}
                    </button>
                  ))}
                </div>
                <form className="space-y-3" onSubmit={submit}>
                  {mode === 'register' && (
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                      className={inputCls}
                      aria-label="Your name"
                    />
                  )}
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    type="email"
                    autoComplete="email"
                    required
                    className={inputCls}
                    aria-label="Email"
                  />
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    className={inputCls}
                    aria-label="Password"
                  />
                  {error && (
                    <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-[13px] leading-relaxed text-red-200" role="alert">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-cobalt flex min-h-[52px] w-full items-center justify-center rounded-full text-sm font-bold disabled:opacity-60"
                  >
                    {busy
                      ? 'Please wait…'
                      : mode === 'login'
                        ? 'Log in & sync library'
                        : 'Create account'}
                  </button>
                  <p className="pt-1 text-center text-[12px] leading-relaxed text-fog">
                    No account? VIBEIFY works fully without one — your library
                    stays on this device.
                  </p>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
