import * as fs from 'fs/promises'
import * as path from 'path'

const productionBase = 'https://pirckheimer-gymnasium.de'
const developmentBase = 'http://127.0.0.1:1111'

export function articleSlug(title: string): string {
  if (!title.trim() || /[\u0000-\u001f\u007f]/.test(title)) {
    throw new Error('Bitte einen Titel ohne Steuerzeichen eingeben.')
  }
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!slug)
    throw new Error(
      'Der Titel muss mindestens einen für den Ordnernamen verwendbaren Buchstaben oder eine Zahl enthalten.'
    )
  return slug
}

export function articleDetails(
  title: string,
  now: Date
): {
  year: string
  directory: string
  content: string
  sectionContent: string
} {
  const slug = articleSlug(title)
  title = title.trim()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'longOffset'
  }).formatToParts(now)
  function part(type: Intl.DateTimeFormatPartTypes): string {
    const value = parts.find((item) => item.type === type)?.value
    if (!value) throw new Error(`Datumskomponente ${type} fehlt.`)
    return value
  }
  const calendarYear = Number(part('year'))
  const startYear = Number(part('month')) >= 9 ? calendarYear : calendarYear - 1
  const year = `${String(startYear % 100).padStart(2, '0')}-${String((startYear + 1) % 100).padStart(2, '0')}`
  const date = `${part('year')}-${part('month')}-${part('day')}`
  const offset = part('timeZoneName').replace(/^GMT/, '') || '+00:00'
  const timestamp = `${date}T${part('hour')}:${part('minute')}:${part('second')}${offset}`
  const directory = `${date}_${slug}`
  const articlePath = `artikel/${year}/${directory}`
  const sectionPath = `artikel/${year}`
  return {
    year,
    directory,
    content: `+++
title = ${JSON.stringify(title)}
date = ${timestamp}
path = "${articlePath}"
template = "article.html"

[taxonomies]
rubrik = []

[extra]
production_url = "${productionBase}/${articlePath}"
dev_url = "${developmentBase}/${articlePath}"
authors = ""
+++

`,
    sectionContent: `+++
title = "Schuljahr ${year}"
transparent = true
render = false

[extra]
production_url = "${productionBase}/${sectionPath}"
dev_url = "${developmentBase}/${sectionPath}"
+++
`
  }
}

function isAlreadyExists(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'EEXIST'
}

export async function createArticle(
  articlesDirectory: string,
  title: string,
  now: Date
): Promise<string> {
  const details = articleDetails(title, now)
  const yearDirectory = path.join(articlesDirectory, details.year)
  const articleDirectory = path.join(yearDirectory, details.directory)
  await fs.mkdir(yearDirectory, { recursive: true })
  try {
    await fs.mkdir(articleDirectory)
  } catch (error) {
    if (isAlreadyExists(error))
      throw new Error(
        `Der Artikelordner „${details.directory}“ existiert bereits.`
      )
    throw error
  }

  const sectionFile = path.join(yearDirectory, '_index.md')
  try {
    await fs.writeFile(sectionFile, details.sectionContent, { flag: 'wx' })
  } catch (error) {
    if (!isAlreadyExists(error)) throw error
    if (!(await fs.stat(sectionFile)).isFile()) {
      throw new Error('Der Schuljahrabschnitt _index.md ist keine Datei.')
    }
  }
  const articleFile = path.join(articleDirectory, 'index.md')
  await fs.writeFile(articleFile, details.content, { flag: 'wx' })
  return articleFile
}
