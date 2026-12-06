export interface FrontMatterEdit {
  start: number
  end: number
  text: string
}

export interface TomlFrontMatter {
  matchEnd: number
  closing: string
  opening: string
  lineEnding: string
  lines: string[]
}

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
