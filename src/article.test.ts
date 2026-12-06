import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'

import * as TOML from '@decimalturn/toml-patch'
import { describe, expect, it } from 'vitest'

import { articleDetails, articleSlug, createArticle } from './article'

describe('articleSlug', () => {
  it('normalizes German umlauts, accents, punctuation, and whitespace', () => {
    expect(articleSlug('  Grüße, Öl & Äpfel!  ')).toBe('gruesse-oel-aepfel')
    expect(articleSlug('Café — Schule')).toBe('cafe-schule')
  })

  it('rejects titles without usable characters or with control characters', () => {
    expect(() => articleSlug('🎓 !!!')).toThrow(/Buchstaben oder eine Zahl/)
    expect(() => articleSlug('Zeile\nZwei')).toThrow(/Steuerzeichen/)
    expect(() => articleSlug('  ')).toThrow(/Titel ohne Steuerzeichen/)
  })
})

describe('articleDetails', () => {
  it('serializes article front matter as TOML with an offset date-time', () => {
    const details = articleDetails(
      'Neuer Artikel',
      new Date('2026-08-31T21:59:59Z')
    )
    const closingDelimiter = details.content.indexOf('\n+++\n', 4)
    const frontMatter = TOML.parse(details.content.slice(4, closingDelimiter))

    expect(frontMatter).toMatchObject({
      title: 'Neuer Artikel',
      path: `artikel/${details.year}/${details.directory}`,
      template: 'article.html',
      taxonomies: { rubrik: [] },
      extra: {
        production_url: `https://pirckheimer-gymnasium.de/artikel/${details.year}/${details.directory}`,
        dev_url: `http://127.0.0.1:1111/artikel/${details.year}/${details.directory}`,
        authors: ''
      }
    })
    expect(frontMatter.date).toBeInstanceOf(TOML.OffsetDateTime)
    expect(frontMatter.date.toISOString()).toBe('2026-08-31T23:59:59+02:00')
  })

  it('escapes the title and formats Berlin summer dates and school years', () => {
    const summer = articleDetails(
      '  Titel "mit" \\ Zeichen  ',
      new Date('2026-08-31T21:59:59Z')
    )

    expect(summer.year).toBe('25-26')
    expect(summer.directory).toBe('2026-08-31_titel-mit-zeichen')
    expect(summer.content).toMatch(/^title = "Titel \\"mit\\" \\\\ Zeichen"$/m)
    expect(summer.content).toMatch(/^date = 2026-08-31T23:59:59\+02:00$/m)
  })

  it('starts the new school year at midnight in Berlin', () => {
    const autumn = articleDetails(
      'Neuer Artikel',
      new Date('2026-08-31T22:00:00Z')
    )
    const articlePath = `artikel/${autumn.year}/${autumn.directory}`

    expect(autumn.year).toBe('26-27')
    expect(autumn.directory).toBe('2026-09-01_neuer-artikel')
    expect(autumn.content).toContain(`path = "${articlePath}"`)
    expect(autumn.content).toContain(
      `production_url = "https://pirckheimer-gymnasium.de/${articlePath}"`
    )
    expect(autumn.content).toContain(
      `dev_url = "http://127.0.0.1:1111/${articlePath}"`
    )
    expect(autumn.content).toMatch(/^\[taxonomies\]\nrubrik = \[\]$/m)
    expect(autumn.content).toMatch(/^authors = ""$/m)
    expect(autumn.sectionContent).toContain('title = "Schuljahr 26-27"')
  })

  it('uses the winter offset for dates after the DST change', () => {
    const details = articleDetails('Winter', new Date('2026-11-04T09:56:00Z'))

    expect(details.content).toMatch(/^date = 2026-11-04T10:56:00\+01:00$/m)
  })

  it('rejects control characters in titles', () => {
    expect(() => articleDetails('Titel\n', new Date())).toThrow(/Steuerzeichen/)
  })
})

describe('createArticle', () => {
  it('creates an article and its missing school-year section', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pgn-article-test-'))
    try {
      const now = new Date('2026-09-01T10:00:00Z')
      const file = await createArticle(root, 'Neuer Artikel', now)
      const details = articleDetails('Neuer Artikel', now)

      expect(await fs.readFile(file, 'utf8')).toBe(details.content)
      expect(
        await fs.readFile(path.join(root, '26-27', '_index.md'), 'utf8')
      ).toBe(details.sectionContent)
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })

  it('does not overwrite existing articles or school-year sections', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pgn-article-test-'))
    try {
      const now = new Date('2026-09-01T10:00:00Z')
      const file = await createArticle(root, 'Neuer Artikel', now)
      const section = path.join(root, '26-27', '_index.md')
      const originalArticle = await fs.readFile(file, 'utf8')

      await expect(createArticle(root, 'Neuer Artikel', now)).rejects.toThrow(
        /existiert bereits/
      )
      expect(await fs.readFile(file, 'utf8')).toBe(originalArticle)

      await fs.writeFile(section, 'Vorhandener Abschnitt')
      await createArticle(root, 'Anderer Artikel', now)
      expect(await fs.readFile(section, 'utf8')).toBe('Vorhandener Abschnitt')
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })

  it('allows only one concurrent creation of the same article', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'pgn-article-test-'))
    try {
      const attempts = await Promise.allSettled([
        createArticle(root, 'Gleichzeitig', new Date('2026-09-01T10:00:00Z')),
        createArticle(root, 'Gleichzeitig', new Date('2026-09-01T10:00:00Z'))
      ])

      expect(
        attempts.filter((attempt) => attempt.status === 'fulfilled')
      ).toHaveLength(1)
      expect(
        attempts.filter((attempt) => attempt.status === 'rejected')
      ).toHaveLength(1)
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})
