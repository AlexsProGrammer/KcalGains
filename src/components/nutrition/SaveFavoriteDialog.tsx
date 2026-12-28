import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { TextInput } from '@/components/ui/field'
import { showToast } from '@/components/ui/toastStore'
import { useT } from '@/i18n'
import { addFavoriteMeal, findFavoriteWithItems, renameFavoriteMeal, type FavoriteMeal } from '@/services/favoritesService'
import type { Meal } from '@/types'

type Props =
  | { meal: Meal; favorite?: undefined; onClose: () => void }
  | { meal?: undefined; favorite: FavoriteMeal; onClose: () => void }

/** Asks for the name of a new favorite, or renames one. */
export function SaveFavoriteDialog({ meal, favorite, onClose }: Props) {
  const { t } = useT()
  const [duplicate] = useState(() => (meal ? findFavoriteWithItems(meal.items) : undefined))
  const [name, setName] = useState(favorite?.label ?? '')
  const [error, setError] = useState(false)

  function save() {
    if (!name.trim()) return setError(true)
    if (favorite) renameFavoriteMeal(favorite.id, name)
    else {
      addFavoriteMeal(meal, name)
      showToast(t.nutrition.savedFavorite)
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={favorite ? t.log.rename : t.log.saveFavorite}
      footer={
        <>
          <DialogClose asChild><Button type="button" variant="secondary">{duplicate ? t.common.close : t.common.cancel}</Button></DialogClose>
          {duplicate ? null : <Button type="button" onClick={save}>{t.common.save}</Button>}
        </>
      }
    >
      {duplicate ? (
        <p>{t.log.duplicateFavorite.replace('{name}', duplicate.label)}</p>
      ) : (
        <form noValidate onSubmit={(event) => { event.preventDefault(); save() }}>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-low">{t.log.favoriteName}</span>
            <TextInput value={name} aria-invalid={error} onChange={(event) => setName(event.target.value)} />
            {error ? <span role="alert" className="mt-1 block text-xs text-danger">{t.log.favoriteNameError}</span> : null}
          </label>
        </form>
      )}
    </Dialog>
  )
}
