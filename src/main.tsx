import '@fontsource-variable/inter/index.css'
import '@/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { loadDictionary } from '@/i18n'
import { AppRoutes } from '@/routes'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { db } from '@/db'
import { getSettings } from '@/db/settingsRepository'
import { seedDatabaseIfEmpty } from '@/db/seed'
import { initializeSearchIndex } from '@/services/searchIndexService'
import { seedExerciseLibraryIfEmpty } from '@/db/exerciseSeed'

void db.open()
  .then(() => seedDatabaseIfEmpty(db))
  .then(() => seedExerciseLibraryIfEmpty(db))
  .then(() => initializeSearchIndex())
  .catch((error: unknown) => {
    console.error('Failed to seed the local food database.', error)
  })

// A data router, which `useBlocker` needs to hold a page with unsaved changes.
const router = createBrowserRouter([{ path: '*', element: <AppRoutes /> }])

// Load the chosen language before the first render, so that no English text flashes.
// A blocked or broken database must not keep the app from starting.
const languageReady = getSettings()
  .then((settings) => loadDictionary(settings.locale))
  .catch((error: unknown) => console.error('Failed to load the language.', error))

void Promise.race([languageReady, new Promise((resolve) => window.setTimeout(resolve, 1500))]).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
    </StrictMode>,
  )
})
