import { parse } from '@decimalturn/toml-patch'

/**
 * A source-range replacement produced by a front-matter editing helper.
 */
export interface FrontMatterEdit {
  /**
   * Inclusive UTF-16 offset in the original document.
   */
  start: number
  /**
   * Exclusive UTF-16 offset in the original document.
   */
  end: number
  /**
   * Text to insert in place of the source range.
   */
  text: string
}

/**
 * Parsed boundaries and values for a document's TOML front matter.
 */
export interface TomlFrontMatter {
  /**
   * Exclusive source offset immediately after the closing delimiter.
   */
  matchEnd: number
  /**
   * Closing `+++` delimiter, including its surrounding whitespace/newline.
   */
  closing: string
  /**
   * Opening `+++` delimiter, optional BOM, and opening newline.
   */
  opening: string
  /**
   * Detected newline sequence used when patching the TOML content.
   */
  lineEnding: string
  /**
   * TOML content between the Markdown front-matter delimiters.
   */
  content: string
  /**
   * Parsed top-level TOML values.
   */
  values: Record<string, unknown>
}

/**
 * Parses the TOML front matter delimited by `+++` at the start of a document.
 *
 * A UTF-8 byte-order mark before the opening delimiter and either LF or CRLF
 * line endings are supported. The delimiter text is retained so callers can
 * rebuild the front matter without changing its boundary formatting. The TOML
 * content is parsed with `@decimalturn/toml-patch`.
 *
 * @param source - Complete document to inspect.
 *
 * @returns Parsed values, delimiters, and source end offset.
 *
 * @throws If no opening/closing delimiters are found or the TOML is malformed.
 */
export function parseTomlFrontMatter(source: string): TomlFrontMatter {
  const match =
    /^(?:\uFEFF?\+\+\+[ \t]*\r?\n)([\s\S]*?)(\r?\n\+\+\+[ \t]*(?:\r?\n|$))/.exec(
      source
    )
  if (!match) {
    throw new Error('Keine TOML-Front-Matter mit +++ gefunden.')
  }

  const content = match[1]
  const closing = match[2]
  // Keep the original opening bytes, including an optional BOM and whitespace.
  const opening = match[0].slice(
    0,
    match[0].length - content.length - closing.length
  )
  const values: unknown = parse(content)
  if (!isTomlTable(values)) {
    throw new Error('Die TOML-Front-Matter muss eine Tabelle enthalten.')
  }

  return {
    matchEnd: match[0].length,
    closing,
    opening,
    lineEnding: match[0].includes('\r\n') ? '\r\n' : '\n',
    content,
    values
  }
}

function isTomlTable(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
