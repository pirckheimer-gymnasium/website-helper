import * as fs from 'fs'
import * as path from 'path'

import { describe, expect, it } from 'vitest'

import { findSpans, unwrapAll, wrap } from './antisearch'

describe('wrap', () => {
  it('wraps text in an antisearch call', () => {
    expect(wrap('Max Mustermann')).toBe(
      '{{ <antisearch text="Max Mustermann" /> }}'
    )
  })

  it('supports Unicode text', () => {
    expect(wrap('Küchner & Co')).toBe(
      '{{ <antisearch text="Küchner & Co" /> }}'
    )
  })
})

describe('findSpans', () => {
  it('finds multiple calls and returns their source positions', () => {
    const source =
      'Vor {{ <antisearch text="A B" /> }}, dann {{ <antisearch text="C" /> }}.'
    const spans = findSpans(source)

    expect(spans.map((span) => span.text)).toEqual(['A B', 'C'])
    expect(source.slice(spans[0].start, spans[0].end)).toBe(
      '{{ <antisearch text="A B" /> }}'
    )
    expect(source.slice(spans[1].start, spans[1].end)).toBe(
      '{{ <antisearch text="C" /> }}'
    )
  })

  it('finds multiline calls and calls escaped in front matter', () => {
    const multilineCall = '{{ <antisearch\ntext="Frau\nBesmens" /> }}'
    const frontMatterCall = 'authors = "{{ <antisearch text=\\"A B\\" /> }}"'

    expect(findSpans(multilineCall).map((span) => span.text)).toEqual([
      'Frau\nBesmens'
    ])
    expect(findSpans(frontMatterCall).map((span) => span.text)).toEqual(['A B'])
  })

  it('returns no matches when the source has no calls', () => {
    expect(findSpans('plain text')).toEqual([])
  })
})

describe('unwrapAll', () => {
  it('replaces every call with its original text', () => {
    expect(
      unwrapAll(
        'Herr {{ <antisearch text="Küchner & Co" /> }} und {{ <antisearch text="A B" /> }}!'
      )
    ).toBe('Herr Küchner & Co und A B!')
  })

  it('unwraps calls in front matter and across multiple lines', () => {
    expect(unwrapAll('authors = "{{ <antisearch text=\\"A B\\" /> }}"')).toBe(
      'authors = "A B"'
    )
    expect(unwrapAll('{{ <antisearch\ntext="Frau\nBesmens" /> }}')).toBe(
      'Frau\nBesmens'
    )
  })
})

describe('website content', () => {
  it('recognizes all literal antisearch calls in Markdown files', () => {
    const contentDirectory = path.resolve(
      process.cwd(),
      '../pgn-website/content'
    )

    function checkDirectory(directory: string): void {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const filePath = path.join(directory, entry.name)
        if (entry.isDirectory()) {
          checkDirectory(filePath)
        } else if (entry.name.endsWith('.md')) {
          const source = fs.readFileSync(filePath, 'utf8')
          const found = findSpans(source).length
          const expected =
            (source.match(/<antisearch\s+text=/g) ?? []).length -
            (source.match(/<antisearch\s+text=\{/g) ?? []).length

          expect(found, filePath).toBe(expected)
        }
      }
    }

    checkDirectory(contentDirectory)
  })
})
