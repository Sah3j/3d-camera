import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import App from './App'

/**
 * Two independent versions of the same site, both always reachable:
 *
 *   /         the immersive, scroll-driven WebGL build
 *   /classic  the original page, unchanged
 *
 * The immersive route is lazy so that visiting /classic never pulls in three.js
 * or starts fetching the model.
 */
const ImmersivePage = lazy(() => import('./immersive/ImmersivePage'))

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense
            fallback={<div style={{ position: 'fixed', inset: 0, background: '#0A0A0A' }} />}
          >
            <ImmersivePage />
          </Suspense>
        }
      />
      <Route path="/classic" element={<App />} />
    </Routes>
  )
}
