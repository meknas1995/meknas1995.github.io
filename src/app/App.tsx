import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'

const Home = lazy(() => import('../pages/Home'))
const Explore = lazy(() => import('../pages/Explore'))
const SearchPage = lazy(() => import('../pages/Search'))
const Vibe = lazy(() => import('../pages/Vibe'))
const Collection = lazy(() => import('../pages/Collection'))
const AlbumPage = lazy(() => import('../pages/Album'))
const ArtistPage = lazy(() => import('../pages/Artist'))
const Library = lazy(() => import('../pages/Library'))
const PlaylistPage = lazy(() => import('../pages/Playlist'))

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
