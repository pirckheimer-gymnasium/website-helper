import { describe, expect, it } from 'vitest'

import {
  getGalleryDescriptionEdit,
  getGalleryFrontMatterEdit,
  isGalleryImage
} from './gallery'

function applyDescription(line: string, start: number, end: number): string {
  const edit = getGalleryDescriptionEdit(line, start, end)
  const result = line.slice(0, edit.start) + edit.text + line.slice(edit.end)
  return (
    result.slice(0, edit.start + edit.cursor) +
    '|' +
    result.slice(edit.start + edit.cursor)
  )
}

describe('isGalleryImage', () => {
  it('recognizes supported image extensions regardless of case', () => {
    for (const fileName of [
      'foto.avif',
      'foto.gif',
      'foto.jpg',
      'foto.jpeg',
      'foto.png',
      'foto.webp',
      'foto.JPEG'
    ]) {
      expect(isGalleryImage(fileName)).toBe(true)
    }
  })

  it('rejects non-image extensions', () => {
    expect(isGalleryImage('index.md')).toBe(false)
    expect(isGalleryImage('foto.svg')).toBe(false)
  })
})

describe('getGalleryFrontMatterEdit', () => {
  it('sorts image names and replaces the gallery in extra', () => {
    const source = `+++
title = "Test"

[extra]
authors = "A B"
gallery = ["alt.jpg"]

[taxonomies]
rubrik = ["Test"]
+++
Text`
    const edit = getGalleryFrontMatterEdit(source, ['foto-2.jpg', 'foto-1.png'])
    const updated =
      source.slice(0, edit.start) + edit.text + source.slice(edit.end)

    expect(updated).toBe(
      source.replace(
        'gallery = ["alt.jpg"]',
        'gallery = ["foto-1.png", "foto-2.jpg"]'
      )
    )
  })

  it('adds an empty gallery when none exists', () => {
    const source = `+++
title = "Test"

[extra]
authors = "A B"
+++
Text`
    const edit = getGalleryFrontMatterEdit(source, [])
    const updated =
      source.slice(0, edit.start) + edit.text + source.slice(edit.end)

    expect(updated).toBe(
      source.replace('authors = "A B"', 'authors = "A B"\ngallery = []')
    )
  })

  it('creates the extra section when it is missing', () => {
    const source = '+++\ntitle = "Test"\n+++\n'
    const edit = getGalleryFrontMatterEdit(source, ['foto.jpg'])

    expect(edit.text).toContain('[extra]\ngallery = [ "foto.jpg" ]')
  })

  it('preserves CRLF line endings in single-line front matter', () => {
    const source = '+++\r\ntitle = "Test"\r\n+++\r\n'
    const edit = getGalleryFrontMatterEdit(source, ['foto.jpg'])

    expect(edit.text).toBe(
      '+++\r\ntitle = "Test"\r\n\r\n[extra]\r\ngallery = [ "foto.jpg" ]\r\n+++\r\n'
    )
  })

  it('preserves comments and unrelated TOML values', () => {
    const source = `+++
title = "Test" # Keep this comment.

[extra]
# Keep this section comment.
authors = "A B"
gallery = ["alt.jpg"]
featured = true

[taxonomies]
rubrik = ["Test"]
+++
Text`
    const edit = getGalleryFrontMatterEdit(source, ['foto.jpg'])

    expect(edit.text).toContain('title = "Test" # Keep this comment.')
    expect(edit.text).toContain('# Keep this section comment.')
    expect(edit.text).toContain('authors = "A B"')
    expect(edit.text).toContain('featured = true')
    expect(edit.text).toContain('rubrik = ["Test"]')
  })

  it('preserves existing descriptions and carries over legacy captions', () => {
    const source = `+++
title = "Test"

[extra]
gallery = [{ filename = "foto.jpg", description = "Früher & heute" }, "ohne-beschreibung.jpg"]
+++`
    const edit = getGalleryFrontMatterEdit(source, [
      'foto.jpg',
      'neu.jpg',
      'ohne-beschreibung.jpg'
    ])

    expect(edit.text).toContain(
      'gallery = [{ filename = "foto.jpg", description = "Früher & heute" }, "neu.jpg", "ohne-beschreibung.jpg"]'
    )

    const legacySource = `+++
title = "Test"

[extra]
gallery = ["foto.jpg"]

[extra.gallery_captions]
"foto.jpg" = "Alte Beschreibung"
+++`
    const migrated = getGalleryFrontMatterEdit(legacySource, ['foto.jpg'])

    expect(migrated.text).toMatch(
      /gallery = \[\{ filename = "foto\.jpg", description = "Alte Beschreibung" \}\]/
    )
  })

  it('rejects a document without TOML front matter', () => {
    expect(() => getGalleryFrontMatterEdit('No Front Matter', [])).toThrow(
      /Keine TOML-Front-Matter/
    )
  })

  it('rejects malformed TOML front matter', () => {
    expect(() =>
      getGalleryFrontMatterEdit('+++\ngallery = [\n+++', [])
    ).toThrow()
  })
})

describe('getGalleryDescriptionEdit', () => {
  const line = 'gallery = ["a.jpg", "foto-1.jpg", "b.jpg"]'
  const expected =
    'gallery = ["a.jpg", { filename = "foto-1.jpg", description = "|" }, "b.jpg"]'

  it('replaces a selected filename and positions the cursor in description', () => {
    expect(applyDescription(line, 22, 22)).toBe(expected)
    expect(applyDescription(line, 21, 31)).toBe(expected)
    expect(applyDescription(line, 20, 32)).toBe(expected)
  })

  it('supports unquoted selections and escapes TOML strings', () => {
    expect(applyDescription('  foto-2.png,', 2, 12)).toBe(
      '  { filename = "foto-2.png", description = "|" },'
    )
    expect(applyDescription('foto-"neu".jpg', 0, 'foto-"neu".jpg'.length)).toBe(
      '{ filename = "foto-\\"neu\\".jpg", description = "|" }'
    )
  })

  it('rejects empty selections and filenames that already have a description', () => {
    expect(() => getGalleryDescriptionEdit('   ', 1, 1)).toThrow(/Keine|Weder/)
    expect(() =>
      getGalleryDescriptionEdit(
        'gallery = [{ filename = "a.jpg", description = "x" }]',
        25,
        25
      )
    ).toThrow(/bereits eine Beschreibung/)
  })
})
