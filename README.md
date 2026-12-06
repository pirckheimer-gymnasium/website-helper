[![version](https://vsmarketplacebadges.dev/version-short/JosefFriedrich.pgn-website-helper.svg)](https://marketplace.visualstudio.com/items?itemName=JosefFriedrich.pgn-website-helper)

# PGN Website Helper (VS Code)

TypeScript-Erweiterung mit Hilfsfunktionen für die PGN-Website. Aktuell: Unterstützung für den Antisearch-Aufruf (`{{ <antisearch text="…" /> }}`), das Namen vor Suchmaschinen versteckt.

- **Antisearch: Auswahl umgeben** (`Strg+Alt+A`, Kontextmenü): umgibt den markierten Text mit der Tera-Komponente: `{{ <antisearch text="…" /> }}`.
- **Antisearch: Markup entfernen**: ersetzt die Aufrufe an der Auswahl bzw. unter dem Cursor durch den Ursprungstext.
- **Klartext-Anzeige**: Aufrufe werden im Editor als Ursprungstext (gepunktet unterstrichen) angezeigt. Cursor oder Auswahl im Aufruf zeigen den Code zum Bearbeiten. Umschalten mit _Antisearch: Klartext-Anzeige umschalten_ oder `pgnWebsiteHelper.showPlainText`.
- **Front Matter: path aus Dateipfad setzen**: setzt den TOML-Schlüssel `path` in der Front Matter einer `index.md` unter `content/artikel/` anhand ihres aktuellen Dateipfads (relativ ab `artikel`); ein fehlender Schlüssel wird ergänzt.
- **Artikel: Neuen Artikel erstellen**: fragt den Titel ab und erstellt und öffnet eine `index.md` mit vorausgefüllter Front Matter unter `content/artikel/`. Der Ordnername besteht aus dem Berliner Datum und einem aus dem Titel abgeleiteten Slug; das Schuljahr beginnt am 1. September. Ein fehlender Schuljahrabschnitt wird angelegt, vorhandene Artikelordner werden nicht überschrieben. Bei mehreren Website-Workspaces wird der des aktiven Editors verwendet oder ein Workspace ausgewählt. Die sichere Erstellung unterstützt lokale Workspace-Ordner.
- **Galerie: Fotos aus Ordner übernehmen**: listet die Bilddateien im Ordner der geöffneten Markdown-Datei im TOML-Schlüssel `gallery` unter `[extra]` auf. Ein vorhandener Eintrag wird ersetzt; Beschreibungen bestehender Galerieeinträge bleiben erhalten. Ein Foto ohne Beschreibung wird als Dateiname eingetragen, ein Foto mit Beschreibung als Objekt:

  ```toml
  [extra]
  gallery = [
    "foto-ohne-beschreibung.jpg",
    { filename = "foto-mit-beschreibung.jpg", description = "Beschreibung des Fotos" }
  ]
  ```

  Die Beschreibung erscheint in der vergrößerten Fotoansicht unter dem Bild.

- **Galerie: Beschreibung zum Foto hinzufügen**: umgibt den Dateinamen
  unter dem Cursor bzw. in der Auswahl (mit oder ohne Anführungszeichen)
  mit `{ filename = "…", description = "" }` und setzt den Cursor
  zwischen die Anführungszeichen von `description`.

Die Klartext-Anzeige gilt in den Sprachen aus `pgnWebsiteHelper.languages` (Standard: Markdown, HTML), auch im Front Matter (`authors`, dort mit `\"` maskiert).

## Installation

Im Repository mit `just install-plugin` installieren. Das Target
kompiliert die Erweiterung, erstellt ein VSIX-Paket und installiert es
im VS-Code-Profil `Zola`. Danach „Developer: Reload Window“ ausführen.

Für die Entwicklung: `npm run watch` und F5 (Extension Development Host).

## Veröffentlichung

Nach `npm install` veröffentlicht `just publish` die in `package.json`
angegebene Version im VS Code Marketplace. Vor einer erneuten
Veröffentlichung muss die Version erhöht werden. `vsce` kompiliert die
Erweiterung über `vscode:prepublish`.

Die Veröffentlichung setzt Zugriff auf den angegebenen Publisher und
eine funktionierende `vsce`-Authentifizierung voraus, etwa eine
bestehende Anmeldung mit `vsce login` oder ein gültiges `VSCE_PAT`.
Globale Azure-DevOps-PATs wurden am 1. Dezember 2026 eingestellt;
Microsoft empfiehlt stattdessen [Trusted Publishing über GitHub
Actions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace),
das dieses lokale Recipe nicht einrichtet.

## Aufbau und Test

- `src/antisearch.ts`: Logik (ohne VS-Code-Abhängigkeit)
- `src/article.ts`: Erstellung neuer Artikel und Schuljahrabschnitte
- `src/frontmatter.ts`: Bearbeitung von TOML-Front-Matter-Schlüsseln
- `src/gallery.ts`: Aktualisierung des Galerie-Eintrags in der Front Matter
- `src/toml-front-matter.ts`: gemeinsame Erkennung und Aufteilung der TOML-Front-Matter
- `src/extension.ts`: Befehle und Editor-Dekorationen
- `npm test`: kompiliert und führt die Vitest-Tests aus, auch gegen alle Aufrufe
  in `content/`; die Tests liegen neben den jeweiligen TypeScript-Modulen

## Lizenz

GNU General Public License, Version 3. Siehe [LICENSE](LICENSE).
