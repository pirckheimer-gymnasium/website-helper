import { parse, patch } from '@decimalturn/toml-patch'

import { parseTomlFrontMatter, type FrontMatterEdit } from './toml-front-matter'

export type { FrontMatterEdit } from './toml-front-matter'

const IMAGE_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp)$/i

/**
 * Reports whether a file name has a supported gallery-image extension.
 *
 * AVIF, GIF, JPEG, JPG, PNG, and WebP extensions are accepted without
 * case-sensitivity.
 */
export function isGalleryImage(fileName: string): boolean {
  return IMAGE_EXTENSION.test(fileName)
}

function isTomlTable(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function existingDescriptions(
  extra: Record<string, unknown>
): Map<string, string> {
  const descriptions = new Map<string, string>()
  const legacyCaptions = extra.gallery_captions
  if (isTomlTable(legacyCaptions)) {
    for (const [filename, description] of Object.entries(legacyCaptions)) {
      if (typeof description === 'string')
        descriptions.set(filename, description)
    }
  }

  const gallery = extra.gallery
  if (Array.isArray(gallery)) {
    for (const entry of gallery) {
      if (!isTomlTable(entry)) continue
      const { filename, description } = entry
      if (typeof filename === 'string' && typeof description === 'string') {
        descriptions.set(filename, description)
      }
    }
  }
  return descriptions
}

function galleryValues(
  fileNames: string[],
  descriptions: Map<string, string>
): (string | { filename: string; description: string })[] {
  const images = [...fileNames].sort((a, b) => a.localeCompare(b))
  return images.map((name) => {
    const description = descriptions.get(name)
    return description ? { filename: name, description } : name
  })
}

/**
 * Creates an edit that synchronizes the TOML gallery with directory contents.
 *
 * File names are sorted, existing descriptions for matching names are kept, and
 * legacy `[extra.gallery_captions]` entries are migrated when possible. The
 * gallery is added to `[extra]` if needed.
 *
 * @param source - Document containing TOML front matter.
 * @param fileNames - Image file names found beside the Markdown document.
 *
 * @returns An edit spanning the complete front matter.
 *
 * @throws If the document has no recognized TOML front matter or its TOML is
 *   malformed.
 */
export function getGalleryFrontMatterEdit(
  source: string,
  fileNames: string[]
): FrontMatterEdit {
  const { matchEnd, closing, content, lineEnding, opening, values } =
    parseTomlFrontMatter(source)
  const extra = isTomlTable(values.extra) ? values.extra : {}
  const gallery = galleryValues(fileNames, existingDescriptions(extra))
  const updated = patch(
    content,
    { ...values, extra: { ...extra, gallery } },
    { bracketSpacing: true, newLine: lineEnding }
  )

  return {
    start: 0,
    end: matchEnd,
    text: opening + updated + closing
  }
}

export interface DescriptionEdit {
  /**
   * Inclusive column offset of the text to replace in the source line.
   */
  start: number
  /**
   * Exclusive column offset of the text to replace in the source line.
   */
  end: number
  /**
   * Replacement text containing the filename and an empty description.
   */
  text: string
  /**
   * Offset within `text` at which the cursor should be placed.
   */
  cursor: number
}

const TOML_STRING = /"(?:\\.|[^"\\])*"/g

/**
 * Creates an edit that turns a selected file name into a described gallery
 * item.
 *
 * A selection may cover all or part of a quoted TOML string, or an unquoted
 * file name. The returned cursor offset points inside the new description.
 *
 * @param line - Single source line containing the file name.
 * @param start - Selection start column, or cursor column for an empty
 *   selection.
 * @param end - Exclusive selection end column.
 *
 * @returns Replacement range, replacement text, and cursor offset.
 *
 * @throws If no file name is selected or the name already has a description.
 */
export function getGalleryDescriptionEdit(
  line: string,
  start: number,
  end: number
): DescriptionEdit {
  let from = start
  let to = end
  let literal: string | undefined

  for (const match of line.matchAll(TOML_STRING)) {
    const matchStart = match.index ?? 0
    const matchEnd = matchStart + match[0].length
    // Expand any selection or cursor inside a quoted TOML string to the
    // complete literal so it remains valid TOML after replacement.
    if (matchStart <= start && end <= matchEnd) {
      from = matchStart
      to = matchEnd
      literal = match[0]
      break
    }
  }

  if (literal === undefined) {
    const selected = line.slice(start, end).trim()
    if (!selected) {
      throw new Error(
        'Weder ein Dateiname in Anführungszeichen noch eine Auswahl gefunden.'
      )
    }
    const offset = line.slice(start, end).indexOf(selected)
    from = start + offset
    to = from + selected.length
    literal = selected
  }

  // A filename immediately following `filename =` already belongs to an
  // object with a description, so wrapping it again would produce invalid TOML.
  if (/filename\s*=\s*$/.test(line.slice(0, from))) {
    throw new Error('Der Dateiname hat bereits eine Beschreibung.')
  }

  const filename =
    literal.startsWith('"') && literal.endsWith('"')
      ? readTomlString(literal)
      : literal
  const toml = patch(
    'gallery = { filename = "", description = "" }',
    { gallery: { filename, description: '' } },
    { bracketSpacing: true }
  )
  const equalsIndex = toml.indexOf('=')
  if (equalsIndex === -1) {
    throw new Error(
      'Die TOML-Galeriebeschreibung konnte nicht serialisiert werden.'
    )
  }
  const text = toml.slice(equalsIndex + 1).trim()
  const descriptionIndex = text.indexOf('description = ""')
  if (descriptionIndex === -1) {
    throw new Error(
      'Die TOML-Galeriebeschreibung konnte nicht serialisiert werden.'
    )
  }
  const cursor = descriptionIndex + 'description = "'.length
  return { start: from, end: to, text, cursor }
}

function readTomlString(value: string): string {
  const parsed: unknown = parse(`value = ${value}`).value
  if (typeof parsed !== 'string') {
    throw new Error('Der Dateiname ist kein gültiger TOML-String.')
  }
  return parsed
}
