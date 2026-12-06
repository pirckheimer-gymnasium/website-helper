import * as fs from 'fs/promises'
import * as path from 'path'

import { OffsetDateTime, stringify } from '@decimalturn/toml-patch'

const productionBase = 'https://pirckheimer-gymnasium.de'
const developmentBase = 'http://127.0.0.1:1111'

/**
 * Converts an article title into a filesystem- and URL-friendly slug.
 *
 * German umlauts are transliterated before Unicode accents and punctuation are
 * removed or normalized to hyphens.
 *
 * @param title - The title to normalize.
 *
 * @returns A lowercase ASCII slug.
 *
 * @throws If the title is blank, contains control characters, or has no usable
 *   letters or digits.
 */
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

/**
 * Builds the article and school-year section content for a title and date.
 *
 * The supplied instant is interpreted in `Europe/Berlin`; the returned article
 * directory includes that local calendar date and the normalized title slug.
 *
 * @param title - Article title used in the front matter and directory name.
 * @param now - Instant used to determine the Berlin date and school year.
 *
 * @returns The school-year name, article directory name, article front matter,
 *   and section front matter.
 *
 * @throws If the title cannot be converted into a valid slug or a date
 *   component is unavailable.
 */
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
  // Format in Berlin time so both the calendar date and UTC offset are
  // independent of the machine running the extension.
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
  // The website's school year starts on September 1 in the Berlin time zone.
  const startYear = Number(part('month')) >= 9 ? calendarYear : calendarYear - 1
  const year = `${String(startYear % 100).padStart(2, '0')}-${String((startYear + 1) % 100).padStart(2, '0')}`
  const date = `${part('year')}-${part('month')}-${part('day')}`
  const offset = part('timeZoneName').replace(/^GMT/, '') || '+00:00'
  const timestamp = `${date}T${part('hour')}:${part('minute')}:${part('second')}${offset}`
  const directory = `${date}_${slug}`
  const articlePath = `artikel/${year}/${directory}`
  const sectionPath = `artikel/${year}`
  const articleFrontMatter = stringify(
    {
      title,
      date: new OffsetDateTime(timestamp),
      path: articlePath,
      template: 'article.html',
      taxonomies: { rubrik: [] },
      extra: {
        production_url: `${productionBase}/${articlePath}`,
        dev_url: `${developmentBase}/${articlePath}`,
        authors: ''
      }
    },
    { trailingNewline: 0 }
  )
  return {
    year,
    directory,
    content: `+++
${articleFrontMatter}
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

/**
 * Creates a new article and, if necessary, its school-year section file.
 *
 * Existing article directories cause the operation to fail rather than
 * overwriting content. An existing `_index.md` section file is left untouched.
 *
 * @param articlesDirectory - The website's `content/artikel` directory.
 * @param title - Title to use for the new article.
 * @param now - Instant used to determine the article date and school year.
 *
 * @returns The absolute path to the new article's `index.md` file.
 *
 * @throws If the article already exists or any required directory or file
 *   operation fails.
 */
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
    // Without `recursive`, this is an exclusive creation that prevents an
    // existing article from being silently overwritten.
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
    // Create the section only when absent; preserve any existing section.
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
