import { patch } from '@decimalturn/toml-patch'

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

/**
 * Reads a string from the top level of TOML front matter.
 *
 * Values inside TOML tables are deliberately ignored. A missing key or a value
 * that is not a string returns `undefined`.
 *
 * @param source - Document containing TOML front matter.
 * @param key - Top-level key to read.
 *
 * @returns The decoded string, or `undefined` if no usable value is present.
 *
 * @throws If the document has no recognized TOML front matter or its TOML is
 *   malformed.
 */
export function getTopLevelTomlString(
  source: string,
  key: string
): string | undefined {
  const { values } = parseTomlFrontMatter(source)
  const value = values[key]
  return typeof value === 'string' ? value : undefined
}

/**
 * Creates a front-matter edit that sets a top-level TOML string.
 *
 * The existing key is patched in place, or a missing key is inserted before the
 * first table. Other front-matter content, comments, delimiters, and
 * line-ending style are preserved.
 *
 * @param source - Document containing TOML front matter.
 * @param key - Top-level key to set.
 * @param value - String value to encode.
 *
 * @returns An edit spanning the complete front matter.
 *
 * @throws If the document has no recognized TOML front matter or its TOML is
 *   malformed.
 */
export function getTopLevelTomlStringEdit(
  source: string,
  key: string,
  value: string
): FrontMatterEdit {
  const { matchEnd, closing, content, lineEnding, opening, values } =
    parseTomlFrontMatter(source)
  const updated = patch(
    content,
    { ...values, [key]: value },
    { newLine: lineEnding }
  )

  return {
    start: 0,
    end: matchEnd,
    text: opening + updated + closing
  }
}
