import { parseTomlFrontMatter, type FrontMatterEdit } from './toml-front-matter'

export type { FrontMatterEdit } from './toml-front-matter'

/**
 * Derives the website URL path for an article index file.
 *
 * @param workspaceRelativeFilePath - Workspace-relative POSIX or Windows path.
 *
 * @returns The path below `artikel/`, without the trailing `index.md`.
 *
 * @throws If the file is not an `index.md` below `content/artikel/`.
 */
export function getArticlePath(workspaceRelativeFilePath: string): string {
  const segments = workspaceRelativeFilePath.replace(/\\/g, '/').split('/')
  const contentIndex = segments.findIndex(
    (segment, index) =>
      segment === 'content' && segments[index + 1] === 'artikel'
  )
  if (contentIndex === -1 || segments.at(-1) !== 'index.md') {
    throw new Error('Die Datei muss eine index.md unter content/artikel sein.')
  }
  return segments.slice(contentIndex + 1, -1).join('/')
}

function topLevelEnd(lines: string[]): number {
  // TOML keys after the first table header are not top-level keys.
  const sectionIndex = lines.findIndex((line) =>
    /^\s*\[+[^\]]+\]+\s*$/.test(line)
  )
  return sectionIndex === -1 ? lines.length : sectionIndex
}

/**
 * Reads a double-quoted string from the top level of TOML front matter.
 *
 * Values inside TOML tables are deliberately ignored. A missing key or a value
 * that does not parse as a JSON string returns `undefined`.
 *
 * @param source - Document containing TOML front matter.
 * @param key - Top-level key to read.
 *
 * @returns The decoded string, or `undefined` if no usable value is present.
 *
 * @throws If the document has no recognized TOML front matter or the quoted
 *   value is malformed.
 */
export function getTopLevelTomlString(
  source: string,
  key: string
): string | undefined {
  const { lines } = parseTomlFrontMatter(source)
  const keyPattern = new RegExp(
    `^\\s*${key}\\s*=\\s*("(?:\\\\.|[^"\\\\])*")\\s*(?:#.*)?$`
  )
  const line = lines
    .slice(0, topLevelEnd(lines))
    .find((candidate) => keyPattern.test(candidate))
  if (!line) return undefined

  const value = keyPattern.exec(line)?.[1]
  if (!value) return undefined
  const parsed: unknown = JSON.parse(value)
  return typeof parsed === 'string' ? parsed : undefined
}

/**
 * Creates a front-matter edit that sets a top-level TOML string.
 *
 * The existing key is replaced in place, or a missing key is inserted before
 * the first table. Other front-matter content, its delimiters, and line-ending
 * style are preserved.
 *
 * @param source - Document containing TOML front matter.
 * @param key - Top-level key to set.
 * @param value - String value to encode.
 *
 * @returns An edit spanning the complete front matter.
 *
 * @throws If the document has no recognized TOML front matter.
 */
export function getTopLevelTomlStringEdit(
  source: string,
  key: string,
  value: string
): FrontMatterEdit {
  const { matchEnd, closing, opening, lineEnding, lines } =
    parseTomlFrontMatter(source)
  // Search and insert only before the first table so nested keys are untouched.
  const end = topLevelEnd(lines)
  const keyPattern = new RegExp(`^(\\s*)${key}\\s*=.*$`)
  const existingIndex = lines
    .slice(0, end)
    .findIndex((line) => keyPattern.test(line))
  const entry = `${key} = ${JSON.stringify(value)}`

  if (existingIndex !== -1) {
    lines[existingIndex] = lines[existingIndex].replace(
      keyPattern,
      (_, indentation: string) => indentation + entry
    )
  } else {
    let insertionIndex = end
    while (insertionIndex > 0 && lines[insertionIndex - 1].trim() === '') {
      insertionIndex--
    }
    lines.splice(insertionIndex, 0, entry)
  }

  return {
    start: 0,
    end: matchEnd,
    text: opening + lines.join(lineEnding) + closing
  }
}
