import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Date bugs only show away from UTC. Set here so that test workers inherit it.
process.env.TZ = 'Europe/Berlin'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
})
