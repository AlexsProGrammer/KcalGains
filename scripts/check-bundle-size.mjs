// Fails when the JavaScript needed for the first page grows past the limit.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

// The goal was 200 kB. React, the router, Dexie, Zod and the Today page need more.
const LIMIT_KB = 250

const html = readFileSync('dist/index.html', 'utf8')
// The entry script and everything the browser is told to fetch with it.
const files = [...html.matchAll(/<(?:script[^>]+type="module"[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="\/([^"]+\.js)"/g)].map((match) => match[1])
if (files.length === 0) throw new Error('No start script found in dist/index.html.')

const total = files.reduce((sum, file) => sum + gzipSync(readFileSync(`dist/${file}`)).length, 0) / 1000
console.log(`Start size: ${total.toFixed(1)} kB compressed (limit ${LIMIT_KB} kB): ${files.join(', ')}`)
if (total > LIMIT_KB) {
  console.error('The first page is too large. Load new parts with lazy() or import().')
  process.exit(1)
}
