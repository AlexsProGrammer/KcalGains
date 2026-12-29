/// <reference types="vite/client" />
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>(['/src/**/*.tsx', '!/src/**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Developer tools are only reachable in development builds. */
const SKIPPED = ['/src/components/DatabaseDebugger.tsx', '/src/components/more/DeveloperPanel.tsx']

/** Brand names, units and symbols that are the same in every language. */
const ALLOWED = [
  'KcalGains', 'Open Food Facts', 'Gemini', 'ChatGPT', 'GitHub', 'JSON', 'IndexedDB', 'Dexie',
  'AlexsProGrammer', 'AlexsdeProgrammer', 'MIT', 'TDEE', 'BMI', 'BMR', 'RPE', 'MMA',
  'kcal', 'kg', 'lb', 'g', 'mg', 'mcg', 'ml', 'MB', 'cm', 'min', 's', 'x', 'P', 'C', 'F', 'v', 'EUR', 'USD', 'GBP', 'CHF',
]

const TEXT_ATTRIBUTES = new Set(['placeholder', 'aria-label', 'title', 'alt', 'label', 'description', 'hint', 'error', 'eyebrow', 'subtitle'])
const MESSAGE_CALLS = /^(showToast|confirm|window\.confirm|alert|window\.alert|set[A-Z]\w*(Error|Message|Status|Notice|Feedback))$/

const hasWords = (text: string) =>
  /\p{L}/u.test(
    ALLOWED.reduce((rest, word) => rest.replace(new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'gu'), ''), text.replace(/&[a-z]+;/g, '')),
  )

/** The string pieces a JSX expression or message argument can put on screen. */
function literals(node: ts.Node): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text]
  if (ts.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.flatMap((span) => [...literals(span.expression), span.literal.text])]
  }
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)]
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind
    if (operator === ts.SyntaxKind.PlusToken) return [...literals(node.left), ...literals(node.right)]
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return literals(node.right)
    if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) {
      return [...literals(node.left), ...literals(node.right)]
    }
  }
  if (ts.isParenthesizedExpression(node)) return literals(node.expression)
  return []
}

export function findFixedText(path: string, source: string): string[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []
  const report = (node: ts.Node, texts: string[]) => {
    for (const text of texts) {
      // A JSON example is the same in every language.
      if (hasWords(text) && !text.startsWith('{ "')) found.push(`${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${text.trim()}`)
    }
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) report(node, [node.text])
    else if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) report(node, literals(node.expression))
    else if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer
      if (value) report(node, literals(value))
    } else if (ts.isCallExpression(node) && MESSAGE_CALLS.test(node.expression.getText())) {
      const [first] = node.arguments
      if (first) report(node, literals(first).filter((text) => /\s|[.!?]$/.test(text)))
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

describe('component texts', () => {
  it('finds fixed words', () => {
    expect(findFixedText('a.tsx', `const a = <p title="Save it">{x ? 'Rest' : t.a} 12 kg</p>`)).toEqual([
      'a.tsx:1 Save it',
      'a.tsx:1 Rest',
    ])
  })

  it('all come from the language files', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !SKIPPED.includes(path))
      .flatMap(([path, source]) => findFixedText(path, source))

    expect(Object.keys(sources).length).toBeGreaterThan(50)
    expect(offenders).toEqual([])
  })
})
