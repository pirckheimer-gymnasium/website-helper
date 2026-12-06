export interface FrontMatterEdit {
  start: number
  end: number
  text: string
}

const IMAGE_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp)$/i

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

export function getGalleryFrontMatterEdit(
  source: string,
  fileNames: string[]
): FrontMatterEdit {
  const match =
    /^(?:\uFEFF?\+\+\+[ \t]*\r?\n)([\s\S]*?)(\r?\n\+\+\+[ \t]*(?:\r?\n|$))/.exec(
      source
    )
  if (!match) {
    throw new Error('Keine TOML-Front-Matter mit +++ gefunden.')
  }

  const content = match[1]
  const closing = match[2]
  const opening = match[0].slice(
    0,
    match[0].length - content.length - closing.length
  )
  const lineEnding = match[0].includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  const extraIndex = lines.findIndex((line) => line.trim() === '[extra]')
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
    end: match[0].length,
    text: opening + lines.join(lineEnding) + closing
  }
}

export interface DescriptionEdit {
  start: number
  end: number
  text: string
  cursor: number
}

const TOML_STRING = /"(?:\\.|[^"\\])*"/g

// start/end sind Spaltenpositionen innerhalb der Zeile; der Cursor steht danach zwischen den Anführungszeichen von description.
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

  if (/filename\s*=\s*$/.test(line.slice(0, from))) {
    throw new Error('Der Dateiname hat bereits eine Beschreibung.')
  }

  const text = `{ filename = ${literal}, description = "" }`
  return { start: from, end: to, text, cursor: text.length - 3 }
}
