import { createJSONStorage, type StateStorage } from 'zustand/middleware'

/**
 * localStorage that never throws: quota-full / private-mode writes are
 * swallowed (app keeps working in-memory) instead of crashing a store
 * update. Reads that fail behave like empty storage.
 */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch {
      // Quota exceeded: drop the bulkiest cache we own and retry once.
      try {
        localStorage.removeItem('vibeify:artist-images:v1')
        localStorage.setItem(name, value)
      } catch {
        /* still full/blocked — in-memory state remains correct */
      }
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      /* ignore */
    }
  },
}

export const safeJSONStorage = () => createJSONStorage(() => safeStorage)
