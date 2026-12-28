import { Button } from '@/components/ui/button'
import { getProfile, updateProfile } from '@/db/profileRepository'
import { updateSettings } from '@/db/settingsRepository'
import { useSettings } from '@/hooks/useSettings'
import { useT } from '@/i18n'
import type { FoodNotice } from '@/schemas/settings.schema'

/** Tells the user once what the food data update changed. */
export function FoodDataNotice() {
  const { t } = useT()
  const { settings } = useSettings()
  const notice = settings.foodNotice

  if (!notice) return null

  function keep(next: FoodNotice) {
    const hasContent = next.addedAllergens.length + next.checkFoods.length + next.checkAiFoods.length > 0
    return updateSettings({ foodNotice: hasContent ? next : undefined })
  }

  async function undoAllergens(current: FoodNotice) {
    const profile = await getProfile()
    await updateProfile({ allergens: profile.allergens.filter((tag) => !current.addedAllergens.includes(tag)) })
    await keep({ ...current, addedAllergens: [] })
  }

  return (
    <div role="status" className="mb-4 space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
      {notice.addedAllergens.length > 0 ? (
        <div>
          <p>{t.food.noticeAllergens.replace('{allergens}', notice.addedAllergens.map((tag) => t.allergen[tag]).join(', '))}</p>
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" onClick={() => void keep({ ...notice, addedAllergens: [] })}>{t.food.noticeKeep}</Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => void undoAllergens(notice)}>{t.food.noticeUndo}</Button>
          </div>
        </div>
      ) : null}
      {notice.checkFoods.length > 0 ? (
        <div>
          <p>{t.food.noticeCheckFoods}</p>
          <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5">
            {notice.checkFoods.map((name) => <li key={name}>{name}</li>)}
          </ul>
          <Button type="button" size="sm" className="mt-2" onClick={() => void keep({ ...notice, checkFoods: [] })}>{t.food.noticeDone}</Button>
        </div>
      ) : null}
      {notice.checkAiFoods.length > 0 ? (
        <div>
          <p>{t.food.noticeCheckAiFoods}</p>
          <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5">
            {notice.checkAiFoods.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}
          </ul>
          <Button type="button" size="sm" className="mt-2" onClick={() => void keep({ ...notice, checkAiFoods: [] })}>{t.food.noticeDone}</Button>
        </div>
      ) : null}
    </div>
  )
}
