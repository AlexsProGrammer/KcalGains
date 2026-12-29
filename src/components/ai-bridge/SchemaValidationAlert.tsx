import { Alert } from '@/components/ui/alert'
import { useT } from '@/i18n'
import type { AiResponseIssue } from '@/services/aiResponseParserService'

export function SchemaValidationAlert({ errors }: { errors: AiResponseIssue[] }) {
  const { t } = useT()
  if (errors.length === 0) return null

  const text = (error: AiResponseIssue) => {
    if (error.code === 'invalidField') return t.ai.invalidField.replace('{field}', error.field)
    if (error.code === 'zeroGrams') return t.log.aiZeroGrams.replace('{name}', error.name)
    if (error.code === 'noDay') return t.log.dayError
    if (error.code === 'saveFailed') return t.log.saveFailed
    return t.ai.errors[error.code]
  }

  return (
    <Alert variant="error" title={t.ai.invalidTitle}>
      {t.ai.invalidText}
      <ul className="mt-2 list-disc pl-5">{errors.map((error) => <li key={text(error)}>{text(error)}</li>)}</ul>
    </Alert>
  )
}
