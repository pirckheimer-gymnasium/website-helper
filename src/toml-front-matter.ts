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
 * Parsed boundaries and lines for a document's TOML front matter.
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
   * Detected newline sequence used to join the front-matter lines.
   */
  lineEnding: string
  /**
   * Front-matter content split into lines, excluding both delimiters.
   */
  lines: string[]
}

/**
 * Parses the TOML front matter delimited by `+++` at the start of a document.
 *
 * A UTF-8 byte-order mark before the opening delimiter and either LF or CRLF
 * line endings are supported. The delimiter text is retained so callers can
 * rebuild the front matter without changing its boundary formatting.
 *
 * @param source - Complete document to inspect.
 *
 * @returns Delimiters, line-ending style, content lines, and the source end
 *   offset.
 *
 * @throws If no opening and closing TOML front-matter delimiters are found.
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

  return {
    matchEnd: match[0].length,
    closing,
    opening,
    lineEnding: match[0].includes('\r\n') ? '\r\n' : '\n',
    lines: content.split(/\r?\n/)
  }
}
