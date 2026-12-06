#!/usr/bin/env node
import * as fs from 'fs/promises'
import * as path from 'path'

import { Command } from 'commander'

import { createArticle } from './article'

const program = new Command()
program
  .name('pgn-website-helper')
  .description('Werkzeuge für die PGN-Website')
  .option('--website <pfad>', 'Website-Hauptverzeichnis', process.cwd())

program
  .command('article')
  .description('Artikel verwalten')
  .command('create <title>')
  .description('Einen neuen Artikel erstellen')
  .configureHelp({ showGlobalOptions: true })
  .action(async (title: string, _options: unknown, command: Command) => {
    const { website } = command.optsWithGlobals<{ website: string }>()
    const articlesDirectory = path.resolve(website, 'content', 'artikel')
    let stat
    try {
      stat = await fs.stat(articlesDirectory)
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        (error.code === 'ENOENT' || error.code === 'ENOTDIR')
      ) {
        throw new Error(
          `Kein Artikelverzeichnis gefunden: ${articlesDirectory}`
        )
      }
      throw error
    }
    if (!stat.isDirectory()) {
      throw new Error(`Kein Artikelverzeichnis gefunden: ${articlesDirectory}`)
    }
    const articleFile = await createArticle(
      articlesDirectory,
      title,
      new Date()
    )
    console.log(articleFile)
  })

program.parseAsync().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
