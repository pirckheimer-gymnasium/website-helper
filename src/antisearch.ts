// The optional backslash also matches quotes escaped in TOML front matter.
const CALL = /\{\{\s*<antisearch\s+text=\\?"(.*?)\\?"\s*\/>\s*\}\}/gs

/**
 * A matched antisearch call and its text in the original source.
 */
export interface SpanMatch {
  /**
   * Inclusive UTF-16 offset of the call's first character.
   */
  start: number
  /**
   * Exclusive UTF-16 offset immediately after the call.
   */
  end: number
  /**
   * Text stored in the call's `text` attribute.
   */
  text: string
}

/**
 * Wraps text in the website's antisearch Tera component.
 *
 * @param text - Text to place in the component's `text` attribute. The value is
 *   inserted verbatim and is not escaped.
 *
 * @returns The component call containing `text`.
 */
export function wrap(text: string): string {
  return `{{ <antisearch text="${text}" /> }}`
}

/**
 * Finds antisearch component calls in source text.
 *
 * The matcher accepts calls spanning multiple lines and quotes escaped in TOML
 * front matter. Returned offsets can be used directly with `String.slice`.
 *
 * @param source - Text that may contain antisearch calls.
 *
 * @returns Matches in source order, with offsets and extracted text.
 */
export function findSpans(source: string): SpanMatch[] {
  const result: SpanMatch[] = []
  for (const m of source.matchAll(CALL)) {
    result.push({ start: m.index, end: m.index + m[0].length, text: m[1] })
  }
  return result
}

/**
 * Replaces every antisearch component call with its original text.
 *
 * @param source - Text that may contain antisearch calls.
 *
 * @returns The source with all recognized calls unwrapped.
 */
export function unwrapAll(source: string): string {
  return source.replace(CALL, (_, text: string) => text)
}
