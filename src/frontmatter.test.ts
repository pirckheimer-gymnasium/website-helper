import { describe, expect, it } from 'vitest'

import {
  getArticlePath,
  getTopLevelTomlString,
  getTopLevelTomlStringEdit
} from './frontmatter'

describe('getArticlePath', () => {
  it('returns the path below content/artikel for POSIX and Windows paths', () => {
    expect(
      getArticlePath('content/artikel/26-27/2026-10-27_smv-fahrt/index.md')
    ).toBe('artikel/26-27/2026-10-27_smv-fahrt')
    expect(
      getArticlePath('content\\artikel\\26-27\\2026-10-27_smv-fahrt\\index.md')
    ).toBe('artikel/26-27/2026-10-27_smv-fahrt')
  })

  it('rejects files outside article index pages', () => {
    expect(() => getArticlePath('content/seite/kontakt/index.md')).toThrow(
      /index\.md unter content\/artikel/
    )
    expect(() => getArticlePath('content/artikel/26-27/artikel.md')).toThrow(
      /index\.md unter content\/artikel/
    )
  })
})

describe('getTopLevelTomlString', () => {
  const source = `+++
title = "Test"
path = "artikel/alt"

[extra]
path = "nicht-der-top-level-pfad"
+++
Text`

  it('reads the top-level string, not a value in a section', () => {
    expect(getTopLevelTomlString(source, 'path')).toBe('artikel/alt')
  })

  it('returns undefined when the top-level key is missing', () => {
    expect(getTopLevelTomlString('+++\ntitle = "Test"\n+++', 'path')).toBe(
      undefined
    )
  })

  it('rejects malformed TOML front matter', () => {
    expect(() => getTopLevelTomlString('+++\npath = [\n+++', 'path')).toThrow()
  })
})

describe('getTopLevelTomlStringEdit', () => {
  it('replaces the top-level value and preserves other sections', () => {
    const source = `+++
title = "Test"
path = "artikel/alt"

[extra]
path = "nicht-der-top-level-pfad"
+++
Text`
    const edit = getTopLevelTomlStringEdit(source, 'path', 'artikel/neu')
    const updated =
      source.slice(0, edit.start) + edit.text + source.slice(edit.end)

    expect(updated).toBe(
      source.replace('path = "artikel/alt"', 'path = "artikel/neu"')
    )
    expect(getTopLevelTomlString(updated, 'path')).toBe('artikel/neu')
  })

  it('inserts a missing key before the first section and escapes its value', () => {
    const source = `+++
title = "Test"

[extra]
featured = true
+++
Text`
    const edit = getTopLevelTomlStringEdit(source, 'path', 'artikel/"neu"')
    const updated =
      source.slice(0, edit.start) + edit.text + source.slice(edit.end)

    expect(updated).toBe(
      source.replace('\n\n[extra]', '\npath = "artikel/\\"neu\\""\n\n[extra]')
    )
    expect(getTopLevelTomlString(updated, 'path')).toBe('artikel/"neu"')
  })

  it('preserves a BOM and CRLF line endings', () => {
    const source = '\uFEFF+++\r\ntitle = "Test"\r\n+++\r\n'
    const edit = getTopLevelTomlStringEdit(source, 'path', 'artikel/neu')

    expect(edit.text).toBe(
      '\uFEFF+++\r\ntitle = "Test"\r\npath = "artikel/neu"\r\n+++\r\n'
    )
  })

  it('rejects a document without TOML front matter', () => {
    expect(() =>
      getTopLevelTomlStringEdit('No Front Matter', 'path', 'artikel/neu')
    ).toThrow(/Keine TOML-Front-Matter/)
  })
})
