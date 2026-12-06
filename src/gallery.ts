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

function readTomlString(value: string): string {
  return JSON.parse(value) as string
}

function existingDescriptions(source: string): Map<string, string> {
  const descriptions = new Map<string, string>()
  const gallery = /^\s*gallery\s*=\s*\[([^\r\n]*)\]/m.exec(source)?.[1] ?? ''
  const entryPattern =
    /\{\s*filename\s*=\s*("(?:\\.|[^"\\])*")\s*,\s*description\s*=\s*("(?:\\.|[^"\\])*")\s*\}/g
  for (const match of gallery.matchAll(entryPattern)) {
    descriptions.set(readTomlString(match[1]), readTomlString(match[2]))
  }

  // Carry captions forward from the legacy table, but never override a
  // description already attached to an entry in `gallery`.
  const lines = source.split(/\r?\n/)
  const legacyIndex = lines.findIndex(
    (line) => line.trim() === '[extra.gallery_captions]'
  )
  let legacyCaptions = ''
  if (legacyIndex !== -1) {
    let sectionEnd = legacyIndex + 1
    while (
      sectionEnd < lines.length &&
      !/^\s*\[[^\]]+\]\s*$/.test(lines[sectionEnd])
    )
      sectionEnd++
    legacyCaptions = lines.slice(legacyIndex + 1, sectionEnd).join('\n')
  }
  const captionPattern =
    /^\s*("(?:\\.|[^"\\])*")\s*=\s*("(?:\\.|[^"\\])*")\s*$/gm
  for (const match of legacyCaptions.matchAll(captionPattern)) {
    const filename = readTomlString(match[1])
    if (!descriptions.has(filename))
      descriptions.set(filename, readTomlString(match[2]))
  }
  return descriptions
}

/**
 * Formats sorted file names as gallery strings or described gallery objects.
 */
function galleryLine(
  fileNames: string[],
  descriptions: Map<string, string>
): string {
  const images = [...fileNames].sort((a, b) => a.localeCompare(b))
  const entries = images.map((name) => {
    const description = descriptions.get(name)
    return description
      ? `{ filename = ${JSON.stringify(name)}, description = ${JSON.stringify(description)} }`
      : JSON.stringify(name)
  })
  return `gallery = [${entries.join(', ')}]`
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
 * @throws If the document has no recognized TOML front matter.
 */
export function getGalleryFrontMatterEdit(
  source: string,
  fileNames: string[]
): FrontMatterEdit {
  const { matchEnd, closing, opening, lineEnding, lines } =
    parseTomlFrontMatter(source)
  const extraIndex = lines.findIndex((line) => line.trim() === '[extra]')
  // Read descriptions before replacing the gallery so they survive a sync.
  const entry = galleryLine(fileNames, existingDescriptions(source))

  if (extraIndex === -1) {
    lines.push('', '[extra]', entry)
  } else {
    let sectionEnd = lines.length
    for (let i = extraIndex + 1; i < lines.length; i++) {
      if (/^\s*\[[^\]]+\]\s*$/.test(lines[i])) {
        sectionEnd = i
        break
      }
    }

    const galleryIndex = lines
      .slice(extraIndex + 1, sectionEnd)
      .findIndex((line) => /^\s*gallery\s*=/.test(line))
    if (galleryIndex !== -1) {
      const index = extraIndex + 1 + galleryIndex
      lines[index] = lines[index].replace(
        /^(\s*)gallery\s*=.*$/,
        (_, indentation: string) => indentation + entry
      )
    } else {
      let insertionIndex = sectionEnd
      while (
        insertionIndex > extraIndex + 1 &&
        lines[insertionIndex - 1].trim() === ''
      ) {
        insertionIndex--
      }
      lines.splice(insertionIndex, 0, entry)
    }
  }

  return {
    start: 0,
    end: matchEnd,
    text: opening + lines.join(lineEnding) + closing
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
    literal = JSON.stringify(selected)
  }

  // A filename immediately following `filename =` already belongs to an
  // object with a description, so wrapping it again would produce invalid TOML.
  if (/filename\s*=\s*$/.test(line.slice(0, from))) {
    throw new Error('Der Dateiname hat bereits eine Beschreibung.')
  }

  const text = `{ filename = ${literal}, description = "" }`
  return { start: from, end: to, text, cursor: text.length - 3 }
}
