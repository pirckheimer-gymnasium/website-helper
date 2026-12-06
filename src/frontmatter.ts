export interface FrontMatterEdit {
  start: number
  end: number
  text: string
}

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

function findTomlFrontMatter(source: string): RegExpExecArray {
  const match =
    /^(?:\uFEFF?\+\+\+[ \t]*\r?\n)([\s\S]*?)(\r?\n\+\+\+[ \t]*(?:\r?\n|$))/.exec(
      source
    )
  if (!match) {
    throw new Error('Keine TOML-Front-Matter mit +++ gefunden.')
  }
  return match
}

function frontMatterLines(match: RegExpExecArray): {
  content: string
  closing: string
  opening: string
  lineEnding: string
  lines: string[]
} {
  const content = match[1]
  const closing = match[2]
  const opening = match[0].slice(
    0,
    match[0].length - content.length - closing.length
  )
  const lineEnding = match[0].includes('\r\n') ? '\r\n' : '\n'
  return {
    content,
    closing,
    opening,
    lineEnding,
    lines: content.split(/\r?\n/)
  }
}

function topLevelEnd(lines: string[]): number {
  const sectionIndex = lines.findIndex((line) =>
    /^\s*\[+[^\]]+\]+\s*$/.test(line)
  )
  return sectionIndex === -1 ? lines.length : sectionIndex
}

export function getTopLevelTomlString(
  source: string,
  key: string
): string | undefined {
  const match = findTomlFrontMatter(source)
  const { lines } = frontMatterLines(match)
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

export function getTopLevelTomlStringEdit(
  source: string,
  key: string,
  value: string
): FrontMatterEdit {
  const match = findTomlFrontMatter(source)
  const { closing, opening, lineEnding, lines } = frontMatterLines(match)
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
    end: match[0].length,
    text: opening + lines.join(lineEnding) + closing
  }
}
