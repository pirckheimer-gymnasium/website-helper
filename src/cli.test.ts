import { spawnSync } from 'child_process'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const cli = path.resolve('dist', 'cli.js')
let root: string

function run(args: string[], cwd = root) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8'
  })
}

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'pgn-cli-test-'))
})

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true })
})

describe('article create CLI', () => {
  it('creates an article in the current website and prints its path', async () => {
    await fs.mkdir(path.join(root, 'content', 'artikel'), { recursive: true })

    const result = run(['article', 'create', 'Neuer Artikel'])
    expect(result.status).toBe(0)
    expect(result.stderr).toBe('')
    const file = result.stdout.trim()
    expect(file).toMatch(
      /[/\\]content[/\\]artikel[/\\]\d{2}-\d{2}[/\\]\d{4}-\d{2}-\d{2}_neuer-artikel[/\\]index\.md$/
    )
    expect(await fs.readFile(file, 'utf8')).toContain('title = "Neuer Artikel"')
    expect(
      await fs.readFile(path.join(file, '..', '..', '_index.md'), 'utf8')
    ).toContain('title = "Schuljahr ')
  })

  it('uses the website option and does not overwrite existing articles', async () => {
    const website = path.join(root, 'website')
    await fs.mkdir(path.join(website, 'content', 'artikel'), {
      recursive: true
    })
    const args = ['article', 'create', 'Testtitel', '--website', website]

    const first = run(args)
    expect(first.status).toBe(0)
    const file = first.stdout.trim()
    expect(file.startsWith(website + path.sep)).toBe(true)
    const content = await fs.readFile(file, 'utf8')
    const second = run(args)
    expect(second.status).not.toBe(0)
    expect(second.stderr).toContain('existiert bereits')
    expect(await fs.readFile(file, 'utf8')).toBe(content)

    const relative = run([
      '--website',
      'website',
      'article',
      'create',
      'Anderer Titel'
    ])
    expect(relative.status).toBe(0)
    expect(relative.stdout.trim().startsWith(website + path.sep)).toBe(true)
  })

  it('rejects invalid titles without creating an article', async () => {
    const articles = path.join(root, 'content', 'artikel')
    await fs.mkdir(articles, { recursive: true })

    const result = run(['article', 'create', '!!!'])
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('Buchstaben oder eine Zahl')
    expect(await fs.readdir(articles)).toEqual([])
  })

  it('rejects missing or non-directory article locations without creating them', async () => {
    const missing = run(['article', 'create', 'Titel'])
    expect(missing.status).not.toBe(0)
    expect(missing.stderr).toContain('Kein Artikelverzeichnis gefunden')
    await expect(fs.stat(path.join(root, 'content'))).rejects.toMatchObject({
      code: 'ENOENT'
    })

    await fs.mkdir(path.join(root, 'content'))
    await fs.writeFile(path.join(root, 'content', 'artikel'), 'not a directory')
    const notDirectory = run(['article', 'create', 'Titel'])
    expect(notDirectory.status).not.toBe(0)
    expect(notDirectory.stderr).toContain('Kein Artikelverzeichnis gefunden')
  })

  it('provides help and rejects missing arguments and unknown commands', () => {
    const help = run(['article', 'create', '--help'])
    expect(help.status).toBe(0)
    expect(help.stdout).toContain('create')
    expect(help.stdout).toContain('<title>')
    expect(help.stdout).toContain('--website')

    for (const args of [
      ['article', 'create'],
      ['article', 'unknown']
    ]) {
      const result = run(args)
      expect(result.status).not.toBe(0)
      expect(result.stderr).not.toBe('')
    }
  })
})
