import { useState } from 'react'
import { Camera, PencilLine, PlusCircle, ScanLine, Sparkles, X } from 'lucide-react'
import { BarcodeScannerModal } from '@/components/food/BarcodeScannerModal'
import { CustomFoodForm } from '@/components/food/CustomFoodForm'
import { useLogActions } from '@/components/log/LogActions'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { db } from '@/db'
import { createFood } from '@/db/foodRepository'
import { useT } from '@/i18n'
import { resolveBarcode } from '@/services/barcodeScannerService'
import { formatMicronutrient, MICRONUTRIENT_KEYS } from '@/services/micronutrientTargetService'
import type { Food } from '@/types'
import { showToast } from '@/components/ui/toastStore'

export function BarcodeNutritionTab() {
  const { t, locale, format } = useT()
  const { logFood } = useLogActions()
  const [barcodeInput, setBarcodeInput] = useState('')
  const [resolvedFood, setResolvedFood] = useState<Food | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLookingUp, setIsLookingUp] = useState(false)

  async function handleLookup(value: string) {
    const barcode = value.trim()
    if (!barcode) return

    setError(null)
    setIsLookingUp(true)

    try {
      const { status, food } = await resolveBarcode(barcode)
      if (!food) {
        setError(status === 'offline' ? t.barcode.offline : status === 'error' ? t.barcode.lookupError : t.barcode.noMatch)
        return
      }
      setResolvedFood(food)
      setIsEditing(false)
    } catch {
      setError(t.barcode.lookupError)
    } finally {
      setIsLookingUp(false)
    }
  }

  async function handleAddToLibrary() {
    if (!resolvedFood) return
    const existing = resolvedFood.barcode ? await db.foods.where('barcode').equals(resolvedFood.barcode).first() : null
    if (existing) {
      showToast(t.barcode.alreadyExists.replace('{name}', resolvedFood.name))
      return
    }

    try {
      await createFood({
        ...resolvedFood,
        isCustom: false,
        source: resolvedFood.source ?? 'barcode',
        barcode: resolvedFood.barcode ?? 'manual',
      })
      showToast(t.barcode.added.replace('{name}', resolvedFood.name))
    } catch {
      setError(t.barcode.addError)
    }
  }

  const macroCards = resolvedFood ? [
    [t.common.calories, `${format.energy(resolvedFood.calories)} kcal`],
    [t.common.protein, `${format.macro(resolvedFood.protein)} g`],
    [t.common.carbs, `${format.macro(resolvedFood.carbs)} g`],
    [t.common.fat, `${format.macro(resolvedFood.fat)} g`],
  ] : []

  return (
    <Card>
      <CardHeader icon={<ScanLine />} title={t.barcode.title} />
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={barcodeInput}
            onChange={(event) => setBarcodeInput(event.target.value)}
            placeholder={t.barcode.placeholder}
            className="min-h-10 flex-1 rounded-md border border-line bg-surface-0 px-3 text-sm text-ink-hi"
          />
          <Button type="button" onClick={() => void handleLookup(barcodeInput)} disabled={!barcodeInput.trim() || isLookingUp}>
            <Camera className="mr-2 h-4 w-4" />
            {isLookingUp ? t.common.lookingUp : t.barcode.lookUp}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setScannerOpen(true)}>
            <Sparkles className="mr-2 h-4 w-4" />
            {t.barcode.scan}
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {resolvedFood && !isEditing ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-0 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.barcode.product}</p>
                  <h3 className="mt-1 text-lg font-semibold text-ink-hi">{resolvedFood.name}</h3>
                  {resolvedFood.brand ? <p className="text-sm text-ink-mid">{resolvedFood.brand}</p> : null}
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                  <PencilLine className="mr-2 h-4 w-4" />
                  {t.barcode.edit}
                </Button>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-4">
                {macroCards.map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-line bg-surface-1 p-3">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-ink-low">{label}</p>
                    <p className="mt-1 text-sm font-semibold text-ink-hi">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-lg border border-line bg-surface-1 p-3">
                <p className="text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.barcode.micronutrients}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {MICRONUTRIENT_KEYS.map((key) => (
                    <div key={key} className="rounded-md border border-line bg-surface-0 p-2">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-ink-low">{t.micro[key]}</p>
                      <p className="mt-1 text-sm font-medium text-ink-hi">{formatMicronutrient(resolvedFood.micros?.[key], key, locale)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => void handleAddToLibrary()}>
                <PlusCircle className="mr-2 h-4 w-4" />
                {t.barcode.addToLibrary}
              </Button>
              <Button type="button" onClick={() => logFood(resolvedFood)}>
                <PlusCircle className="mr-2 h-4 w-4" />
                {t.log.logFood}
              </Button>
            </div>
          </div>
        ) : null}

        {resolvedFood && isEditing ? (
          <CustomFoodForm
            initialFood={resolvedFood}
            onSaved={(food) => {
              setResolvedFood(food)
              setIsEditing(false)
              showToast(t.food.updated.replace('{name}', food.name))
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : null}

        {!resolvedFood ? (
          <div className="rounded-xl border border-dashed border-line bg-surface-0 p-5 text-sm text-ink-mid">
            {t.barcode.scanPrompt}
          </div>
        ) : null}
      </CardContent>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onFoodResolved={(food) => {
          setResolvedFood(food)
          setScannerOpen(false)
          showToast(t.barcode.resolved.replace('{name}', food.name))
        }}
      />
    </Card>
  )
}
