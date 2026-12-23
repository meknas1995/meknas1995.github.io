import type { User } from 'firebase/auth'
import { create } from 'zustand'
import { initAnalytics, loadFirebase } from '../services/firebase'
import { pullAndMerge, setSyncErrorHandler, startSync, stopSync } from '../services/sync'
import { useUi } from './ui'

export interface AuthUser {
  uid: string
  email: string
  displayName: string
}

interface AuthState {
  user: AuthUser | null
  /** true until Firebase reports the initial auth state */
  loading: boolean
  busy: boolean
  init: () => void
  signIn: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const toAuthUser = (u: User): AuthUser => ({
  uid: u.uid,
  email: u.email ?? '',
  displayName: u.displayName || u.email?.split('@')[0] || 'Listener',
})

/** Turn Firebase auth error codes into messages a human can act on. */
export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/password login is not enabled yet. Enable it in Firebase console \u2192 Authentication \u2192 Sign-in method.'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.'
    case 'auth/email-already-in-use':
      return 'An account with this email already exists \u2014 try logging in.'
    case 'auth/weak-password':
      return 'Password is too weak \u2014 use at least 6 characters.'
    case 'auth/invalid-email':
      return 'That email address does not look valid.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a bit and try again.'
    case 'auth/network-request-failed':
      return 'Network error \u2014 check your connection and try again.'
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase. Add it in Authentication \u2192 Settings \u2192 Authorized domains.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

let initialized = false

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  busy: false,

  init: () => {
    if (initialized) return
    initialized = true
    void initAnalytics()
    setSyncErrorHandler((message) => useUi.getState().toast(message))
    void (async () => {
      try {
        const [{ auth }, { onAuthStateChanged }] = await Promise.all([
          loadFirebase(),
          import('firebase/auth'),
        ])
        onAuthStateChanged(auth, (fbUser) => {
          if (fbUser) {
            set({ user: toAuthUser(fbUser), loading: false })
            // Pull + merge cloud library, then keep it synced on changes.
            void pullAndMerge(fbUser.uid).then(() => startSync(fbUser.uid))
          } else {
            stopSync()
            set({ user: null, loading: false })
          }
        })
      } catch {
        // Firebase unreachable — app keeps working fully logged out.
        set({ user: null, loading: false })
      }
    })()
  },

  signIn: async (email, password) => {
    set({ busy: true })
    try {
      const [{ auth }, { signInWithEmailAndPassword }] = await Promise.all([
        loadFirebase(),
        import('firebase/auth'),
      ])
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } finally {
      set({ busy: false })
    }
  },

  register: async (name, email, password) => {
    set({ busy: true })
    try {
      const [{ auth }, { createUserWithEmailAndPassword, updateProfile }] =
        await Promise.all([loadFirebase(), import('firebase/auth')])
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      )
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() })
        set({ user: toAuthUser(cred.user) })
      }
    } finally {
      set({ busy: false })
    }
  },

  logout: async () => {
    stopSync()
    const [{ auth }, { signOut }] = await Promise.all([
      loadFirebase(),
      import('firebase/auth'),
    ])
    await signOut(auth)
  },
}))
