import * as assert from 'assert'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { findSpans, unwrapAll, wrap } from './antisearch'
import { articleDetails, articleSlug, createArticle } from './article'
import {
  getArticlePath,
  getTopLevelTomlString,
  getTopLevelTomlStringEdit
} from './frontmatter'
import {
  getGalleryDescriptionEdit,
  getGalleryFrontMatterEdit,
  isGalleryImage
} from './gallery'

assert.strictEqual(
  wrap('Max Mustermann'),
  '{{ <antisearch text="Max Mustermann" /> }}'
)
const w = wrap('Küchner & Co')
assert.deepStrictEqual(
  findSpans(w).map((s) => s.text),
  ['Küchner & Co']
)
assert.strictEqual(unwrapAll(`Herr ${w}!`), 'Herr Küchner & Co!')
assert.strictEqual(
  unwrapAll('authors = "{{ <antisearch text=\\"A B\\" /> }}"'),
  'authors = "A B"'
)
const multilineCall = '{{ <antisearch\ntext="Frau\nBesmens" /> }}'
assert.deepStrictEqual(
  findSpans(multilineCall).map((s) => s.text),
  ['Frau\nBesmens']
)
assert.strictEqual(unwrapAll(multilineCall), 'Frau\nBesmens')

const gallerySource = `+++
title = "Test"

[extra]
authors = "A B"
gallery = ["alt.jpg"]

[taxonomies]
rubrik = ["Test"]
+++
Text`
const galleryEdit = getGalleryFrontMatterEdit(gallerySource, [
  'foto-2.jpg',
  'foto-1.png'
])
assert.strictEqual(
  gallerySource.slice(0, galleryEdit.start) +
    galleryEdit.text +
    gallerySource.slice(galleryEdit.end),
  gallerySource.replace(
    'gallery = ["alt.jpg"]',
    'gallery = ["foto-1.png", "foto-2.jpg"]'
  )
)
assert.strictEqual(isGalleryImage('foto.JPEG'), true)
assert.strictEqual(isGalleryImage('index.md'), false)
assert.throws(
  () => getGalleryFrontMatterEdit('No Front Matter', []),
  /Keine TOML-Front-Matter/
)

const describedGallerySource = `+++
title = "Test"

[extra]
gallery = [{ filename = "foto.jpg", description = "Früher & heute" }, "ohne-beschreibung.jpg"]
+++`
const describedGalleryEdit = getGalleryFrontMatterEdit(describedGallerySource, [
  'foto.jpg',
  'neu.jpg',
  'ohne-beschreibung.jpg'
])
assert.strictEqual(
  describedGallerySource.slice(0, describedGalleryEdit.start) +
    describedGalleryEdit.text +
    describedGallerySource.slice(describedGalleryEdit.end),
  describedGallerySource.replace(
    'gallery = [{ filename = "foto.jpg", description = "Früher & heute" }, "ohne-beschreibung.jpg"]',
    'gallery = [{ filename = "foto.jpg", description = "Früher & heute" }, "neu.jpg", "ohne-beschreibung.jpg"]'
  )
)

const legacyCaptionSource = `+++
title = "Test"

[extra]
gallery = ["foto.jpg"]

[extra.gallery_captions]
"foto.jpg" = "Alte Beschreibung"
+++`
const migratedGalleryEdit = getGalleryFrontMatterEdit(legacyCaptionSource, [
  'foto.jpg'
])
assert.match(
  migratedGalleryEdit.text,
  /gallery = \[\{ filename = "foto\.jpg", description = "Alte Beschreibung" \}\]/
)

function applyDescription(line: string, start: number, end: number): string {
  const edit = getGalleryDescriptionEdit(line, start, end)
  const result = line.slice(0, edit.start) + edit.text + line.slice(edit.end)
  return (
    result.slice(0, edit.start + edit.cursor) +
    '|' +
    result.slice(edit.start + edit.cursor)
  )
}
const descriptionLine = 'gallery = ["a.jpg", "foto-1.jpg", "b.jpg"]'
const expectedDescription =
  'gallery = ["a.jpg", { filename = "foto-1.jpg", description = "|" }, "b.jpg"]'
assert.strictEqual(
  applyDescription(descriptionLine, 22, 22),
  expectedDescription
)
assert.strictEqual(
  applyDescription(descriptionLine, 21, 31),
  expectedDescription
)
assert.strictEqual(
  applyDescription(descriptionLine, 20, 32),
  expectedDescription
)
assert.strictEqual(
  applyDescription('  foto-2.png,', 2, 12),
  '  { filename = "foto-2.png", description = "|" },'
)
assert.throws(
  () =>
    getGalleryDescriptionEdit(
      'gallery = [{ filename = "a.jpg", description = "x" }]',
      25,
      25
    ),
  /bereits eine Beschreibung/
)
assert.throws(() => getGalleryDescriptionEdit('   ', 1, 1), /Keine|Weder/)

const pathSource = `+++
title = "Test"
path = "artikel/alt"

[extra]
path = "nicht-der-top-level-pfad"
+++
Text`
const pathEdit = getTopLevelTomlStringEdit(pathSource, 'path', 'artikel/neu')
const updatedPathSource =
  pathSource.slice(0, pathEdit.start) +
  pathEdit.text +
  pathSource.slice(pathEdit.end)
assert.strictEqual(
  updatedPathSource,
  pathSource.replace('path = "artikel/alt"', 'path = "artikel/neu"')
)
assert.strictEqual(
  getTopLevelTomlString(updatedPathSource, 'path'),
  'artikel/neu'
)

const missingPathSource = `+++
title = "Test"

[extra]
featured = true
+++
Text`
const missingPathEdit = getTopLevelTomlStringEdit(
  missingPathSource,
  'path',
  'artikel/"neu"'
)
const insertedPathSource =
  missingPathSource.slice(0, missingPathEdit.start) +
  missingPathEdit.text +
  missingPathSource.slice(missingPathEdit.end)
assert.strictEqual(
  insertedPathSource,
  missingPathSource.replace(
    '\n\n[extra]',
    '\npath = "artikel/\\"neu\\""\n\n[extra]'
  )
)
assert.strictEqual(
  getTopLevelTomlString(insertedPathSource, 'path'),
  'artikel/"neu"'
)
assert.throws(
  () => getTopLevelTomlStringEdit('No Front Matter', 'path', 'artikel/neu'),
  /Keine TOML-Front-Matter/
)

assert.strictEqual(
  getArticlePath('content/artikel/26-27/2026-10-27_smv-fahrt/index.md'),
  'artikel/26-27/2026-10-27_smv-fahrt'
)
assert.strictEqual(
  getArticlePath('content\\artikel\\26-27\\2026-10-27_smv-fahrt\\index.md'),
  'artikel/26-27/2026-10-27_smv-fahrt'
)
assert.throws(
  () => getArticlePath('content/seite/kontakt/index.md'),
  /index\.md unter content\/artikel/
)
assert.throws(
  () => getArticlePath('content/artikel/26-27/artikel.md'),
  /index\.md unter content\/artikel/
)

const missingGallerySource = `+++
title = "Test"

[extra]
authors = "A B"
+++
Text`
const missingGalleryEdit = getGalleryFrontMatterEdit(missingGallerySource, [])
assert.strictEqual(
  missingGallerySource.slice(0, missingGalleryEdit.start) +
    missingGalleryEdit.text +
    missingGallerySource.slice(missingGalleryEdit.end),
  missingGallerySource.replace(
    'authors = "A B"',
    'authors = "A B"\ngallery = []'
  )
)

// Echte Daten aus content/: alle Aufrufe werden erkannt.
let count = 0
function walk(dir: string): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      walk(p)
    } else if (e.name.endsWith('.md')) {
      const src = fs.readFileSync(p, 'utf8')
      const found = findSpans(src).length
      assert.strictEqual(
        found,
        (src.match(/<antisearch\s+text=/g) ?? []).length -
          (src.match(/<antisearch\s+text=\{/g) ?? []).length,
        p
      )
      count += found
    }
  }
}
async function testArticles(): Promise<void> {
  assert.strictEqual(
    articleSlug('  Grüße, Öl & Äpfel!  '),
    'gruesse-oel-aepfel'
  )
  assert.strictEqual(articleSlug('Café — Schule'), 'cafe-schule')
  assert.throws(() => articleSlug('🎓 !!!'), /Buchstaben oder eine Zahl/)
  assert.throws(
    () => articleDetails('Zeile\nZwei', new Date()),
    /Steuerzeichen/
  )
  assert.throws(() => articleDetails('Titel\n', new Date()), /Steuerzeichen/)

  const summer = articleDetails(
    '  Titel "mit" \\ Zeichen  ',
    new Date('2026-08-31T21:59:59Z')
  )
  assert.strictEqual(summer.year, '25-26')
  assert.strictEqual(summer.directory, '2026-08-31_titel-mit-zeichen')
  assert.match(summer.content, /^title = "Titel \\"mit\\" \\\\ Zeichen"$/m)
  assert.match(summer.content, /^date = 2026-08-31T23:59:59\+02:00$/m)
  const autumn = articleDetails(
    'Neuer Artikel',
    new Date('2026-08-31T22:00:00Z')
  )
  assert.strictEqual(autumn.year, '26-27')
  assert.strictEqual(autumn.directory, '2026-09-01_neuer-artikel')
  const articlePath = `artikel/${autumn.year}/${autumn.directory}`
  assert.match(autumn.content, new RegExp(`^path = "${articlePath}"$`, 'm'))
  assert.ok(
    autumn.content.includes(
      `production_url = "https://pirckheimer-gymnasium.de/${articlePath}"`
    )
  )
  assert.ok(
    autumn.content.includes(`dev_url = "http://127.0.0.1:1111/${articlePath}"`)
  )
  assert.match(autumn.content, /^\[taxonomies\]\nrubrik = \[\]$/m)
  assert.match(autumn.content, /^authors = ""$/m)
  assert.match(
    articleDetails('Winter', new Date('2026-11-04T09:56:00Z')).content,
    /^date = 2026-11-04T10:56:00\+01:00$/m
  )

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pgn-article-test-'))
  try {
    const now = new Date('2026-09-01T10:00:00Z')
    const file = await createArticle(root, 'Neuer Artikel', now)
    const yearDirectory = path.join(root, '26-27')
    const section = path.join(yearDirectory, '_index.md')
    assert.strictEqual(
      fs.readFileSync(file, 'utf8'),
      articleDetails('Neuer Artikel', now).content
    )
    assert.strictEqual(
      fs.readFileSync(section, 'utf8'),
      articleDetails('Neuer Artikel', now).sectionContent
    )
    await assert.rejects(
      createArticle(root, 'Neuer Artikel', now),
      /existiert bereits/
    )
    assert.strictEqual(
      fs.readFileSync(file, 'utf8'),
      articleDetails('Neuer Artikel', now).content
    )
    fs.writeFileSync(section, 'Vorhandener Abschnitt')
    await createArticle(root, 'Anderer Artikel', now)
    assert.strictEqual(
      fs.readFileSync(section, 'utf8'),
      'Vorhandener Abschnitt'
    )
    const attempts = await Promise.allSettled([
      createArticle(root, 'Gleichzeitig', now),
      createArticle(root, 'Gleichzeitig', now)
    ])
    assert.strictEqual(
      attempts.filter((attempt) => attempt.status === 'fulfilled').length,
      1
    )
    assert.strictEqual(
      attempts.filter((attempt) => attempt.status === 'rejected').length,
      1
    )
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

testArticles()
  .then(() => {
    console.log('ok (Artikelerstellung geprüft)')
    walk(path.join(__dirname, '../../pgn-website/content'))
    console.log(`ok (${count} Aufrufe aus content geprüft)`)
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
