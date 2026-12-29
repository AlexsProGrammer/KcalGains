import type { Table } from 'dexie'
import { z } from 'zod'
import { db } from '@/db'
import { addSplitAllergens, hasUnclearBasis, mergeFoodNotice, repairFood } from '@/db/foodDataRepair'
import { repairAiFoods, repairMeal } from '@/db/mealMigrations'
import { isCopiedPlanDay } from '@/db/migrations'
import { dropDefaultMicronutrientTargets, keepTrainingInActivity, mergeWeightsPerDay, rekeyDailyLogs } from '@/db/targetMigrations'
import { getSettings, updateSettings } from '@/db/settingsRepository'
import type { FoodNotice } from '@/schemas/settings.schema'
import {
  BACKUP_TABLES,
  LOCAL_BACKUP_ENTRIES,
  LOCAL_BACKUP_KEYS,
  type BackupTableName,
} from '@/services/backupTables'
import { markExported } from '@/services/backupReminder'
import type { Food } from '@/types'
import { toDateKey } from '@/utils/dates'

export const BACKUP_VERSION = 6
/** Older files hold food data that needs the same repair as the database upgrade. */
const FIRST_VERSION_WITH_ALLERGEN_STATUS = 3
/** Older files hold plan days copied into `trainingContext`, which would override the plan. */
const FIRST_VERSION_WITH_CALCULATED_PLAN_DAYS = 4
/** Older files can hold several weights per day and settings from before the training calories choice. */
const FIRST_VERSION_WITH_ONE_WEIGHT_PER_DAY = 5
/** Older files hold meal items without names, and AI foods with the values of the whole amount. */
const FIRST_VERSION_WITH_NAMED_ITEMS = 6

export type { BackupTableName }
export type BackupSectionName = BackupTableName | 'local'

export const BACKUP_SECTIONS: BackupSectionName[] = [...BACKUP_TABLES.map((entry) => entry.name), 'local']

export type BackupSelection = Partial<Record<BackupSectionName, boolean>>

export const DEFAULT_BACKUP_SELECTION = Object.fromEntries(
  BACKUP_SECTIONS.map((name) => [name, true]),
) as Record<BackupSectionName, boolean>

export type ImportMode = 'overwrite' | 'merge'

export type ImportTableSummary = { added: number; updated: number; skipped: number }
export type ImportSummary = Partial<Record<BackupSectionName, ImportTableSummary>>

export type InvalidRecord = {
  table: BackupSectionName
  id: string
  issues: string[]
  record: unknown
}

export type BackupFile = {
  version: number
  exportedAt: Date
  local?: Record<string, unknown>
  invalidRecords?: InvalidRecord[]
} & Partial<Record<BackupTableName, unknown[]>>

export type ExportResult = {
  payload: BackupFile
  /** Number of records per section that had to be set aside. */
  invalid: Partial<Record<BackupSectionName, number>>
}

export type ImportError = 'invalid-json' | 'not-a-backup' | 'newer-version' | 'nothing-selected' | 'write-failed'

type Row = { id: string; createdAt?: unknown; updatedAt?: unknown }

export type TablePreview = {
  /** False when the file does not contain this table, which then stays as it is. */
  present: boolean
  records: Row[]
  /** Records in the file that could not be read. */
  skipped: number
  skippedIds: string[]
  /** Records stored on this device. */
  current: number
}

export type LocalPreview = {
  present: boolean
  data: Record<string, unknown>
  skipped: number
  current: number
}

export type ImportPreview = {
  tables: Record<BackupTableName, TablePreview>
  local: LocalPreview
  /** What the repair of an old file changed, for the user to check. */
  notice: FoodNotice
}

export function normalizeBackupSelection(selection?: BackupSelection | null): Record<BackupSectionName, boolean> {
  return { ...DEFAULT_BACKUP_SELECTION, ...selection }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value != null && typeof value === 'object' && !Array.isArray(value)

const toNumber = (value: unknown, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback)

/** Repairs workouts saved by older versions, which stored numbers as text or left fields out. */
function repairWorkout(record: unknown): unknown {
  if (!isObject(record)) return record

  const repairSet = (set: unknown) => {
    if (!isObject(set)) return set
    const weightKg = toNumber(set.weightKg, toNumber(set.weight))
    return { ...set, reps: toNumber(set.reps), weightKg, rpe: set.rpe == null ? undefined : Number(set.rpe) }
  }

  if (Array.isArray(record.sets) && record.exercises == null && record.type != null) {
    return {
      ...record,
      title: record.title ?? 'Workout',
      durationMinutes: toNumber(record.durationMinutes),
      caloriesBurned: toNumber(record.caloriesBurned),
      sets: record.sets.map((set) => {
        const repaired = repairSet(set)
        return isObject(repaired) ? { ...repaired, weight: toNumber(repaired.weight) } : repaired
      }),
    }
  }

  if (Array.isArray(record.exercises)) {
    return {
      ...record,
      exercises: record.exercises.map((exercise) =>
        isObject(exercise)
          ? { ...exercise, sets: Array.isArray(exercise.sets) ? exercise.sets.map(repairSet) : [] }
          : exercise,
      ),
    }
  }

  return record
}

type Checked =
  | { ok: true; record: unknown; parsed: unknown }
  | { ok: false; issues: string[] }

/** `record` is the input (repaired if needed), `parsed` is what the schema makes of it. */
function check(name: BackupSectionName, schema: z.ZodTypeAny, input: unknown): Checked {
  let record = input
  let result = schema.safeParse(record)

  if (!result.success && name === 'workouts') {
    record = repairWorkout(input)
    result = schema.safeParse(record)
  }

  if (result.success) return { ok: true, record, parsed: result.data }

  return {
    ok: false,
    issues: result.error.issues.map((issue) => `${issue.path.join('.') || 'record'}: ${issue.message}`),
  }
}

function recordId(record: unknown, fallback: string): string {
  return isObject(record) && typeof record.id === 'string' ? record.id : fallback
}

function readLocal(key: string): unknown {
  const raw = window.localStorage.getItem(key)
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

/** An empty list, a plan without meals or a workout without exercises is as good as nothing. */
function isEmptyLocal(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (Array.isArray(value)) return value.length === 0
  if (!isObject(value)) return false
  return [value.exercises, value.meals].some((list) => Array.isArray(list) && list.length === 0)
}

/** Splits localStorage data (from this device or a file) into usable and unusable parts. */
function sortLocal(source: (key: string) => unknown) {
  const data: Record<string, unknown> = {}
  const invalid: InvalidRecord[] = []

  for (const { key, isList, schema } of LOCAL_BACKUP_ENTRIES) {
    const value = source(key)
    if (value === undefined) continue

    const entries = isList && Array.isArray(value) ? value : [value]
    const valid: unknown[] = []

    for (const entry of entries) {
      // A list that is not a list is unusable as a whole.
      const checked = isList && !Array.isArray(value)
        ? { ok: false as const, issues: ['Expected a list'] }
        : check('local', schema, entry)
      if (checked.ok) valid.push(checked.record)
      else invalid.push({ table: 'local', id: recordId(entry, key), issues: checked.issues, record: entry })
    }

    if (isList && Array.isArray(value)) data[key] = valid
    else if (!isList && valid.length > 0) data[key] = valid[0]
  }

  return { data, invalid }
}

function downloadBackup(payload: BackupFile, prefix: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `${prefix}-${toDateKey()}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export async function exportDatabaseToJson(
  selection?: BackupSelection | null,
  filePrefix = 'kcalgains-backup',
): Promise<ExportResult> {
  const include = normalizeBackupSelection(selection)
  const payload: BackupFile = { version: BACKUP_VERSION, exportedAt: new Date() }
  const invalidRecords: InvalidRecord[] = []

  for (const { name, table, schema } of BACKUP_TABLES) {
    if (!include[name]) continue

    const valid: unknown[] = []
    for (const stored of await (table() as Table<unknown>).toArray()) {
      const checked = check(name, schema, stored)
      if (checked.ok) valid.push(checked.record)
      else invalidRecords.push({ table: name, id: recordId(stored, ''), issues: checked.issues, record: stored })
    }
    payload[name] = valid
  }

  if (include.local) {
    const { data, invalid } = sortLocal(readLocal)
    const filled = Object.fromEntries(Object.entries(data).filter(([, value]) => !isEmptyLocal(value)))
    if (Object.keys(filled).length > 0) payload.local = filled
    invalidRecords.push(...invalid)
  }

  if (invalidRecords.length > 0) payload.invalidRecords = invalidRecords

  const invalid: ExportResult['invalid'] = {}
  for (const entry of invalidRecords) invalid[entry.table] = (invalid[entry.table] ?? 0) + 1

  downloadBackup(payload, filePrefix)
  if (BACKUP_SECTIONS.every((name) => include[name])) markExported()
  return { payload, invalid }
}

const EnvelopeSchema = z.object({
  version: z.number().int().positive(),
  exportedAt: z.coerce.date(),
  local: z.record(z.unknown()).optional(),
  invalidRecords: z.array(z.object({ table: z.string(), id: z.string() }).passthrough()).optional(),
  ...(Object.fromEntries(BACKUP_TABLES.map(({ name }) => [name, z.array(z.unknown()).optional()])) as Record<
    BackupTableName,
    z.ZodOptional<z.ZodArray<z.ZodUnknown>>
  >),
})

export type PreviewResult = { success: true; preview: ImportPreview } | { success: false; error: ImportError }

/** Reads a backup file and reports what it holds. Writes nothing. */
export async function previewImport(file: File): Promise<PreviewResult> {
  let json: unknown

  try {
    json = JSON.parse(await file.text())
  } catch {
    return { success: false, error: 'invalid-json' }
  }

  if (isObject(json) && typeof json.version === 'number' && json.version > BACKUP_VERSION) {
    return { success: false, error: 'newer-version' }
  }

  // The envelope leaves missing tables missing, so "not in the file" stays distinct from "empty".
  const envelope = EnvelopeSchema.safeParse(json)
  if (!envelope.success) return { success: false, error: 'not-a-backup' }
  const source = envelope.data

  if (!source.local && BACKUP_TABLES.every(({ name }) => source[name] === undefined)) {
    return { success: false, error: 'not-a-backup' }
  }

  const tables = {} as ImportPreview['tables']
  const notice: FoodNotice = { addedAllergens: [], checkFoods: [], checkAiFoods: [] }

  const beforeMealData = source.version < FIRST_VERSION_WITH_NAMED_ITEMS
  const aiRepair = beforeMealData && source.foods ? repairAiFoods(source.foods, source.meals ?? []) : null
  if (aiRepair) notice.checkAiFoods.push(...aiRepair.check)
  // A meal can use a food that is only on this device.
  const knownFoods = new Map(
    beforeMealData ? [...(await db.foods.toArray()), ...((aiRepair?.foods ?? []) as Food[])].filter(isObject).map((food) => [food.id as string, food as Food]) : [],
  )
  const locale = (await getSettings()).locale

  const beforeDayData = source.version < FIRST_VERSION_WITH_ONE_WEIGHT_PER_DAY

  function upgradeTargets(name: BackupTableName, entry: unknown): unknown {
    if (!beforeDayData || !isObject(entry)) return entry
    if (name === 'profile') return dropDefaultMicronutrientTargets(entry)
    if (name === 'settings' && (source.profile?.length ?? 0) > 0) {
      const settings = { ...entry }
      keepTrainingInActivity(settings)
      return settings
    }
    return entry
  }

  function upgrade(name: BackupTableName, entry: unknown): unknown {
    if (source.version >= FIRST_VERSION_WITH_ALLERGEN_STATUS || !isObject(entry)) return entry
    if (name === 'foods') {
      const food = repairFood(entry)
      if (hasUnclearBasis(food)) notice.checkFoods.push(String(food.name))
      return food
    }
    if (name === 'profile') {
      const { profile, added } = addSplitAllergens(entry)
      notice.addedAllergens.push(...added)
      return profile
    }
    return entry
  }

  for (const { name, table, schema } of BACKUP_TABLES) {
    let incoming = source[name]
    if (name === 'foods' && aiRepair) incoming = aiRepair.foods
    if (name === 'meals' && beforeMealData) incoming = incoming?.map((meal) => repairMeal(meal, knownFoods, locale))
    if (name === 'trainingContext' && source.version < FIRST_VERSION_WITH_CALCULATED_PLAN_DAYS) {
      incoming = incoming?.filter((entry) => !(isObject(entry) && isCopiedPlanDay(entry)))
    }
    if (name === 'weightLogs' && beforeDayData) incoming = incoming && mergeWeightsPerDay(incoming)
    if (name === 'dailyLogs' && beforeDayData) incoming = incoming && rekeyDailyLogs(incoming)
    const records: Row[] = []
    const skippedIds = (source.invalidRecords ?? []).filter((entry) => entry.table === name).map((entry) => entry.id)
    let skipped = skippedIds.length

    for (const entry of incoming ?? []) {
      const checked = check(name, schema, upgradeTargets(name, upgrade(name, entry)))
      if (checked.ok) {
        records.push(checked.parsed as Row)
      } else {
        skipped += 1
        skippedIds.push(recordId(entry, ''))
      }
    }

    // Version 1 wrote unselected tables as empty lists. A table of which nothing
    // can be read must not count as "empty" either.
    const present = incoming !== undefined && (records.length > 0 || (source.version >= 2 && skipped === 0))
    tables[name] = { present, records, skipped, skippedIds, current: await table().count() }
  }

  const { data, invalid } = sortLocal((key) => source.local?.[key])
  const onDevice = sortLocal(readLocal).data
  const local: LocalPreview = {
    present: Object.values(data).some((value) => !isEmptyLocal(value)),
    data,
    skipped: invalid.length,
    current: Object.values(onDevice).filter((value) => !isEmptyLocal(value)).length,
  }

  return { success: true, preview: { tables, local, notice } }
}

function recordTimestamp(record: Row): number | null {
  const raw = record.updatedAt ?? record.createdAt
  if (raw == null) return null

  const time = raw instanceof Date ? raw.getTime() : new Date(String(raw)).getTime()
  return Number.isNaN(time) ? null : time
}

/** When the two cannot be compared, the local record is kept. */
function isIncomingNewer(incoming: Row, existing: Row): boolean {
  const incomingTime = recordTimestamp(incoming)
  const existingTime = recordTimestamp(existing)
  return incomingTime !== null && existingTime !== null && incomingTime > existingTime
}

/** Returns false when the browser storage refused a value. */
function writeLocal(data: Record<string, unknown>, mode: ImportMode): boolean {
  try {
    for (const [key, incoming] of Object.entries(data)) {
      if (isEmptyLocal(incoming)) continue

      let next = incoming
      const current = readLocal(key)

      if (mode === 'merge' && !isEmptyLocal(current)) {
        if (key !== LOCAL_BACKUP_KEYS.favoriteMeals || !Array.isArray(current)) continue
        const known = new Set(current.map((entry) => recordId(entry, '')))
        next = [...current, ...(incoming as unknown[]).filter((entry) => !known.has(recordId(entry, '')))]
      }

      window.localStorage.setItem(key, JSON.stringify(next))

      if (key === LOCAL_BACKUP_KEYS.activeWorkout) {
        window.dispatchEvent(new CustomEvent('kcalgains-workout-sync', { detail: next }))
      }
    }
    return true
  } catch {
    return false
  }
}

export type ImportResult =
  | { success: true; mode: ImportMode; summary: ImportSummary; localFailed: boolean }
  | { success: false; error: ImportError }

/** The sections that an import with this selection would write. */
export function affectedSections(preview: ImportPreview, selection?: BackupSelection | null): BackupSectionName[] {
  const include = normalizeBackupSelection(selection)
  return BACKUP_SECTIONS.filter(
    (name) => include[name] && (name === 'local' ? preview.local.present : preview.tables[name].present),
  )
}

export async function applyImport(
  preview: ImportPreview,
  mode: ImportMode,
  selection?: BackupSelection | null,
): Promise<ImportResult> {
  const affected = affectedSections(preview, selection)
  if (affected.length === 0) return { success: false, error: 'nothing-selected' }

  const selected = BACKUP_TABLES.filter(({ name }) => affected.includes(name))
  const summary: ImportSummary = {}

  try {
    if (selected.length > 0) {
      await db.transaction('rw', selected.map(({ table }) => table() as Table<unknown>), async () => {
        for (const { name, table } of selected) {
          const target = table() as unknown as Table<Row, string>
          const { records, skipped, skippedIds } = preview.tables[name]
          const counts = { added: 0, updated: 0, skipped }
          summary[name] = counts
          // Copies, because the database hooks write into the objects they receive.
          const incoming = records.map((record) => ({ ...record }))

          if (mode === 'overwrite') {
            // A local record stays when the file's copy of it cannot be read.
            const keep = new Set(skippedIds)
            for (const record of incoming) keep.delete(record.id)
            await target.bulkDelete((await target.toCollection().primaryKeys()).filter((id) => !keep.has(id)))
            await target.bulkAdd(incoming)
            counts.added = incoming.length
            continue
          }

          const existing = new Map((await target.toArray()).map((record) => [record.id, record]))
          const writes: Row[] = []

          for (const record of incoming) {
            const current = existing.get(record.id)
            if (!current) counts.added += 1
            else if (isIncomingNewer(record, current)) counts.updated += 1
            else {
              counts.skipped += 1
              continue
            }
            writes.push(record)
          }

          await target.bulkPut(writes)
        }
      })
    }
  } catch {
    return { success: false, error: 'write-failed' }
  }

  const relevant: FoodNotice = {
    // A merge can keep the profile on this device, and then nothing was added to it.
    addedAllergens: summary.profile && summary.profile.added + summary.profile.updated > 0 ? preview.notice.addedAllergens : [],
    checkFoods: affected.includes('foods') ? preview.notice.checkFoods : [],
    checkAiFoods: affected.includes('foods') ? preview.notice.checkAiFoods : [],
  }
  if (mergeFoodNotice(undefined, relevant)) {
    const { foodNotice } = await getSettings()
    await updateSettings({ foodNotice: mergeFoodNotice(foodNotice, relevant) })
  }

  // Only now: localStorage cannot take part in the transaction.
  const localFailed = affected.includes('local') && !writeLocal(preview.local.data, mode)

  return { success: true, mode, summary, localFailed }
}
