import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Database } from 'firebase/database'

/**
 * VIBEIFY Firebase (project: vibeify-musix).
 *
 * The web apiKey below is Firebase *client* configuration — it identifies
 * the project to Google's servers and is safe to ship in a frontend bundle.
 * Real protection comes from Firebase Auth + Realtime Database security
 * rules (see README "Firebase" section), not from hiding this config.
 *
 * Every value can be overridden at build time with VITE_FIREBASE_* env
 * vars (see .env.example).
 *
 * The SDK is loaded lazily (dynamic import) so it stays out of the main
 * bundle — playback/search never wait on Firebase.
 */
const env = import.meta.env

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAMMjgDRFFz3v2kPNR_5jX8ccpSYYWKPAE',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'vibeify-musix.firebaseapp.com',
  databaseURL:
    env.VITE_FIREBASE_DATABASE_URL ||
    'https://vibeify-musix-default-rtdb.firebaseio.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'vibeify-musix',
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || 'vibeify-musix.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '133971192757',
  appId:
    env.VITE_FIREBASE_APP_ID || '1:133971192757:web:872f1ad19c37984f7107fc',
}

export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Database
}

let servicesPromise: Promise<FirebaseServices> | null = null

export function loadFirebase(): Promise<FirebaseServices> {
  if (!servicesPromise) {
    servicesPromise = (async () => {
      const [{ initializeApp }, { getAuth }, { getDatabase }] =
        await Promise.all([
          import('firebase/app'),
          import('firebase/auth'),
          import('firebase/database'),
        ])
      const app = initializeApp(firebaseConfig)
      return { app, auth: getAuth(app), db: getDatabase(app) }
    })()
  }
  return servicesPromise
}

/**
 * Analytics is optional and only starts where the browser supports it
 * (it needs cookies/IndexedDB and a measurementId; failures are ignored
 * so playback/library never depend on it).
 */
export async function initAnalytics(): Promise<void> {
  try {
    const [{ app }, { getAnalytics, isSupported }] = await Promise.all([
      loadFirebase(),
      import('firebase/analytics'),
    ])
    if (await isSupported()) getAnalytics(app)
  } catch {
    /* analytics unavailable — app works fine without it */
  }
}
