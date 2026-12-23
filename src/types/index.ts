export interface Track {
  id: string
  title: string
  artist: string
  duration: number
  artwork: string
}

export interface Album {
  key: string
  title: string
  artist: string
  artwork: string
  tracks: Track[]
}

export interface Artist {
  name: string
  artwork: string
  tracks: Track[]
}

export interface Playlist {
  id: string
  name: string
  description: string
  tracks: Track[]
  createdAt: number
}

export type RepeatMode = 'off' | 'all' | 'one'
