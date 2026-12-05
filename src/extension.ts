import * as vscode from 'vscode'
import { findSpans, wrap } from './antisearch'
import { articleSlug, createArticle } from './article'
import { getArticlePath, getTopLevelTomlStringEdit } from './frontmatter'
import {
  getGalleryDescriptionEdit,
  getGalleryFrontMatterEdit,
  isGalleryImage
} from './gallery'

const hiddenType = vscode.window.createTextEditorDecorationType({
  textDecoration: 'none; display: none;'
})
const plainType = vscode.window.createTextEditorDecorationType({})

function config(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration('pgnWebsiteHelper')
}

function refresh(editor: vscode.TextEditor): void {
  const languages = config().get<string[]>('languages', [])
  const enabled =
    config().get<boolean>('showPlainText', true) &&
    languages.includes(editor.document.languageId)
  if (!enabled) {
    editor.setDecorations(hiddenType, [])
    editor.setDecorations(plainType, [])
    return
  }
  const doc = editor.document
  const hide: vscode.DecorationOptions[] = []
  const plain: vscode.DecorationOptions[] = []
  for (const span of findSpans(doc.getText())) {
    const range = new vscode.Range(
      doc.positionAt(span.start),
      doc.positionAt(span.end)
    )
    // Unter dem Cursor bzw. in einer Auswahl bleibt das Markup editierbar sichtbar.
    if (editor.selections.some((s) => s.intersection(range))) continue
    hide.push({
      range,
      hoverMessage: new vscode.MarkdownString(
        'Antisearch-Filter: `' + span.text + '`'
      )
    })
    plain.push({
      range: new vscode.Range(range.start, range.start),
      renderOptions: {
        before: {
          contentText: span.text,
          color: new vscode.ThemeColor('editorCodeLens.foreground'),
          textDecoration: 'underline dotted'
        }
      }
    })
  }
  editor.setDecorations(hiddenType, hide)
  editor.setDecorations(plainType, plain)
}

function refreshAll(): void {
  vscode.window.visibleTextEditors.forEach(refresh)
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    hiddenType,
    plainType,
    vscode.commands.registerCommand(
      'pgnWebsiteHelper.articleCreate',
      async () => {
        try {
          const folders = await Promise.all(
            (vscode.workspace.workspaceFolders ?? []).map(async (folder) => {
              try {
                const stat = await vscode.workspace.fs.stat(
                  vscode.Uri.joinPath(folder.uri, 'content', 'artikel')
                )
                return stat.type & vscode.FileType.Directory
                  ? folder
                  : undefined
              } catch (error) {
                if (
                  error instanceof vscode.FileSystemError &&
                  error.code === 'FileNotFound'
                )
                  return undefined
                throw error
              }
            })
          )
          const candidates = folders.filter(
            (folder): folder is vscode.WorkspaceFolder => folder !== undefined
          )
          if (candidates.length === 0)
            throw new Error(
              'Kein Workspace-Ordner mit content/artikel gefunden.'
            )

          const activeFolder = vscode.window.activeTextEditor
            ? vscode.workspace.getWorkspaceFolder(
                vscode.window.activeTextEditor.document.uri
              )
            : undefined
          const folder =
            candidates.find(
              (candidate) =>
                candidate.uri.toString() === activeFolder?.uri.toString()
            ) ??
            (candidates.length === 1
              ? candidates[0]
              : (
                  await vscode.window.showQuickPick(
                    candidates.map((candidate) => ({
                      label: candidate.name,
                      description: candidate.uri.fsPath,
                      folder: candidate
                    })),
                    {
                      placeHolder:
                        'Website-Workspace für den neuen Artikel auswählen',
                      ignoreFocusOut: true
                    }
                  )
                )?.folder)
          if (!folder) return
          if (folder.uri.scheme !== 'file') {
            throw new Error(
              'Artikel können nur in lokalen Workspace-Ordnern sicher erstellt werden.'
            )
          }
          const title = await vscode.window.showInputBox({
            prompt: 'Titel des neuen Artikels',
            validateInput: (value) => {
              try {
                articleSlug(value)
                return undefined
              } catch (error) {
                return error instanceof Error ? error.message : String(error)
              }
            }
          })
          if (title === undefined) return
          const articlesDirectory = vscode.Uri.joinPath(
            folder.uri,
            'content',
            'artikel'
          ).fsPath
          const articleFile = await createArticle(
            articlesDirectory,
            title,
            new Date()
          )
          const document = await vscode.workspace.openTextDocument(
            vscode.Uri.file(articleFile)
          )
          await vscode.window.showTextDocument(document)
        } catch (error) {
          void vscode.window.showErrorMessage(
            `Artikel konnte nicht erstellt oder geöffnet werden: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    ),
    vscode.commands.registerTextEditorCommand(
      'pgnWebsiteHelper.antisearchWrap',
      (editor, edit) => {
        for (const sel of editor.selections) {
          if (!sel.isEmpty)
            edit.replace(sel, wrap(editor.document.getText(sel)))
        }
      }
    ),
    vscode.commands.registerTextEditorCommand(
      'pgnWebsiteHelper.antisearchUnwrap',
      (editor, edit) => {
        const spans = findSpans(editor.document.getText())
        for (const sel of editor.selections) {
          for (const span of spans) {
            const range = new vscode.Range(
              editor.document.positionAt(span.start),
              editor.document.positionAt(span.end)
            )
            if (sel.intersection(range)) edit.replace(range, span.text)
          }
        }
      }
    ),
    vscode.commands.registerCommand(
      'pgnWebsiteHelper.antisearchToggleDisplay',
      async () => {
        await config().update(
          'showPlainText',
          !config().get<boolean>('showPlainText'),
          vscode.ConfigurationTarget.Global
        )
      }
    ),
    vscode.commands.registerTextEditorCommand(
      'pgnWebsiteHelper.pathUpdate',
      async (editor) => {
        const document = editor.document
        if (document.languageId !== 'markdown') {
          void vscode.window.showErrorMessage(
            'Der Front-Matter-Pfad kann nur in Markdown-Dateien angepasst werden.'
          )
          return
        }

        try {
          const source = document.getText()
          const path = getArticlePath(
            vscode.workspace.asRelativePath(document.uri)
          )
          const edit = getTopLevelTomlStringEdit(source, 'path', path)
          const applied = await editor.edit((builder) => {
            builder.replace(
              new vscode.Range(
                document.positionAt(edit.start),
                document.positionAt(edit.end)
              ),
              edit.text
            )
          })
          if (!applied) {
            void vscode.window.showErrorMessage(
              'Der path-Eintrag konnte nicht aktualisiert werden.'
            )
            return
          }
          void vscode.window.showInformationMessage(
            `Front-Matter-Pfad auf „${path}“ gesetzt.`
          )
        } catch (error) {
          void vscode.window.showErrorMessage(
            `Front-Matter-Pfad konnte nicht aktualisiert werden: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    ),
    vscode.commands.registerTextEditorCommand(
      'pgnWebsiteHelper.gallerySync',
      async (editor) => {
        const document = editor.document
        if (document.languageId !== 'markdown') {
          void vscode.window.showErrorMessage(
            'Die Galerie kann nur in Markdown-Dateien aktualisiert werden.'
          )
          return
        }

        try {
          const directory = vscode.Uri.joinPath(document.uri, '..')
          const entries = await vscode.workspace.fs.readDirectory(directory)
          const images = entries
            .filter(
              ([name, type]) =>
                type === vscode.FileType.File && isGalleryImage(name)
            )
            .map(([name]) => name)
          const edit = getGalleryFrontMatterEdit(document.getText(), images)
          const applied = await editor.edit((builder) => {
            builder.replace(
              new vscode.Range(
                document.positionAt(edit.start),
                document.positionAt(edit.end)
              ),
              edit.text
            )
          })
          if (!applied) {
            void vscode.window.showErrorMessage(
              'Der gallery-Eintrag konnte nicht aktualisiert werden.'
            )
            return
          }
          void vscode.window.showInformationMessage(
            `${images.length} Foto(s) in gallery eingetragen.`
          )
        } catch (error) {
          void vscode.window.showErrorMessage(
            `gallery konnte nicht aktualisiert werden: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    ),
    vscode.commands.registerTextEditorCommand(
      'pgnWebsiteHelper.galleryDescription',
      async (editor) => {
        const selection = editor.selection
        if (!selection.isSingleLine) {
          void vscode.window.showErrorMessage(
            'Bitte einen einzelnen Dateinamen markieren.'
          )
          return
        }

        try {
          const line = selection.active.line
          const edit = getGalleryDescriptionEdit(
            editor.document.lineAt(line).text,
            selection.start.character,
            selection.end.character
          )
          const applied = await editor.edit((builder) => {
            builder.replace(
              new vscode.Range(line, edit.start, line, edit.end),
              edit.text
            )
          })
          if (!applied) {
            void vscode.window.showErrorMessage(
              'Die Beschreibung konnte nicht eingefügt werden.'
            )
            return
          }
          const cursor = new vscode.Position(line, edit.start + edit.cursor)
          editor.selection = new vscode.Selection(cursor, cursor)
        } catch (error) {
          void vscode.window.showErrorMessage(
            `Beschreibung konnte nicht eingefügt werden: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    ),
    vscode.window.onDidChangeActiveTextEditor(
      (editor) => editor && refresh(editor)
    ),
    vscode.window.onDidChangeVisibleTextEditors(refreshAll),
    vscode.window.onDidChangeTextEditorSelection((e) => refresh(e.textEditor)),
    vscode.workspace.onDidChangeTextDocument((e) => {
      vscode.window.visibleTextEditors
        .filter((ed) => ed.document === e.document)
        .forEach(refresh)
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('pgnWebsiteHelper')) refreshAll()
    })
  )
  refreshAll()
}

export function deactivate(): void {}
