// Aufruf der Tera-Komponente; im Front Matter sind die Anführungszeichen mit \ maskiert.
const CALL = /\{\{\s*<antisearch\s+text=\\?"(.*?)\\?"\s*\/>\s*\}\}/gs

export interface SpanMatch {
  start: number
  end: number
  text: string
}

/**
 * Umgibt Text mit dem Aufruf der Tera-Komponente antisearch.
 */
export function wrap(text: string): string {
  return `{{ <antisearch text="${text}" /> }}`
}

/**
 * Alle Antisearch-Aufrufe eines Textes.
 */
export function findSpans(source: string): SpanMatch[] {
  const result: SpanMatch[] = []
  for (const m of source.matchAll(CALL)) {
    result.push({ start: m.index, end: m.index + m[0].length, text: m[1] })
  }
  return result
}

/**
 * Ersetzt alle Aufrufe im Text durch den Ursprungstext.
 */
export function unwrapAll(source: string): string {
  return source.replace(CALL, (_, text: string) => text)
}
