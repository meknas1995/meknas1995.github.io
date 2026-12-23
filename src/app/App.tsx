import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'

const loaders = {
  Home: () => import('../pages/Home'),
  Explore: () => import('../pages/Explore'),
  SearchPage: () => import('../pages/Search'),
  Vibe: () => import('../pages/Vibe'),
  Collection: () => import('../pages/Collection'),
  AlbumPage: () => import('../pages/Album'),
  ArtistPage: () => import('../pages/Artist'),
  Library: () => import('../pages/Library'),
  PlaylistPage: () => import('../pages/Playlist'),
}
const Home = lazy(loaders.Home)
const Explore = lazy(loaders.Explore)
const SearchPage = lazy(loaders.SearchPage)
const Vibe = lazy(loaders.Vibe)
const Collection = lazy(loaders.Collection)
const AlbumPage = lazy(loaders.AlbumPage)
const ArtistPage = lazy(loaders.ArtistPage)
const Library = lazy(loaders.Library)
const PlaylistPage = lazy(loaders.PlaylistPage)

function Loading() {
  return (
    <div className="space-y-4 px-5 pt-4 md:px-8" aria-label="Loading">
      <div className="skeleton h-56 rounded-[28px]" />
      <div className="skeleton h-8 w-64 rounded" />
      <div className="flex gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton aspect-square w-44 flex-none rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export default function App() {
  // Warm every route chunk shortly after first paint so page changes are
  // instant instead of lingering on the previous page while a chunk loads.
  useEffect(() => {
    const warm = () => Object.values(loaders).forEach((load) => void load().catch(() => {}))
    const idle = window.requestIdleCallback?.bind(window)
    if (idle) {
      const id = idle(warm, { timeout: 2500 })
      return () => window.cancelIdleCallback?.(id)
    }
    const t = setTimeout(warm, 1200)
    return () => clearTimeout(t)
  }, [])
  return (
    <HashRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="explore" element={<Explore />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="vibe" element={<Vibe />} />
            <Route path="collection/:slug" element={<Collection />} />
            <Route path="album/:title" element={<AlbumPage />} />
            <Route path="artist/:name" element={<ArtistPage />} />
            <Route path="library" element={<Library />} />
            <Route path="playlist/:id" element={<PlaylistPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
