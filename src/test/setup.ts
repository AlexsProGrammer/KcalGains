import 'fake-indexeddb/auto'
import { loadDictionary } from '@/i18n/dictionaries'

// The app loads German on demand; tests switch languages without waiting.
await loadDictionary('de')
