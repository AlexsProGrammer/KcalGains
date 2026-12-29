import { afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db'
import { resolveBarcode } from '@/services/barcodeScannerService'
import { fetchProductByBarcode, parseOpenFoodFactsProduct } from '@/services/openFoodFactsService'

const product = {
  code: '4000000000000',
  product_name: 'Salted crackers',
  nutriments: { 'energy-kcal_100g': 450, sodium_100g: 0.4, 'vitamin-d_100g': 7.5e-7, calcium_100g: 0 },
  allergens_tags: ['en:milk', 'en:crustaceans'],
}

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

afterEach(() => vi.unstubAllGlobals())

it('converts grams to mg and µg and leaves missing values out', () => {
  const { micros } = parseOpenFoodFactsProduct(product)!
  expect(micros?.sodiumMg).toBe(400)
  expect(micros?.vitaminDMcg).toBe(0.75)
  expect(micros?.calciumMg).toBe(0)
  expect(micros?.ironMg).toBeUndefined()
  expect(parseOpenFoodFactsProduct({ ...product, nutriments: {} })!.micros).toBeUndefined()
})

it('reads allergens, and keeps the status unknown without a usable list', () => {
  expect(parseOpenFoodFactsProduct(product)).toMatchObject({ allergenTags: ['lactose', 'shellfish'], allergenStatus: 'known' })
  expect(parseOpenFoodFactsProduct({ ...product, allergens_tags: [] })!.allergenStatus).toBe('unknown')
  expect(parseOpenFoodFactsProduct({ ...product, allergens_tags: ['de:irgendwas'] })!.allergenStatus).toBe('unknown')
})

describe('barcode lookup', () => {
  it('does not save the product', async () => {
    respond({ product })
    expect((await resolveBarcode(product.code)).status).toBe('found')
    expect(await db.foods.count()).toBe(0)
  })

  it('tells missing, failed and offline apart', async () => {
    respond({ status: 0 }, 404)
    expect((await fetchProductByBarcode('1')).status).toBe('not_found')
    respond({}, 500)
    expect((await fetchProductByBarcode('1')).status).toBe('error')
    vi.stubGlobal('navigator', { onLine: false })
    expect((await fetchProductByBarcode('1')).status).toBe('offline')
  })
})
