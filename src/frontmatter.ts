import { parseTomlFrontMatter, type FrontMatterEdit } from './toml-front-matter'

export type { FrontMatterEdit } from './toml-front-matter'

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
  const sectionIndex = lines.findIndex((line) =>
    /^\s*\[+[^\]]+\]+\s*$/.test(line)
  )
  return sectionIndex === -1 ? lines.length : sectionIndex
}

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

export function getTopLevelTomlStringEdit(
  source: string,
  key: string,
  value: string
): FrontMatterEdit {
  const { matchEnd, closing, opening, lineEnding, lines } =
    parseTomlFrontMatter(source)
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
