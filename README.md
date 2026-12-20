# Familienchronik

Strukturierte Markdown-Sammlung von Familienchroniken mit allen Originalfotos als Quellenreferenz – und eine interaktive, mobile-first Übersicht.

**🌐 Live:** https://jfuerlinger.github.io/familienchronik/

| Stammbaum | Zeitraum | Personen | Originalfotos |
|---|---|---|---|
| [Leitner](content/trees/leitner.md) | 1613–2005 | 118 (11 Generationen) | 143 |

## Ordnerstruktur

```
content/
  trees/<baum>.md              Metadaten & Einführung je Stammbaum
  people/<id>.md               eine Datei pro Person (YAML-Frontmatter + Text)
  sources/<baum>/IMG_xxxx.md   eine Datei pro Originalfoto (Inhalt, Lesbarkeit, Personen)
public/images/<baum>/          Originalfotos (unveränderte Dateinamen)
public/thumbs/<baum>/          verkleinerte Vorschaubilder
scripts/build-content.mjs      liest alle Markdown-Dateien, prüft Querverweise, erzeugt die Daten für die Website
src/                           Website (Vite + TypeScript)
tests/                         Integritätstests (npm test)
```

Die Markdown-Dateien sind die einzige Datenquelle. Jeder Push auf `main` testet, baut und veröffentlicht die Website automatisch über GitHub Actions.

## Einen weiteren Stammbaum hinzufügen

1. **Stammbaum anlegen:** `content/trees/<baum>.md` mit Frontmatter `id`, `title`, `subtitle`, `period` (Vorlage: `leitner.md`).
2. **Fotos ablegen:** nach `public/images/<baum>/` (Originalnamen behalten); Vorschaubilder gleichen Namens nach `public/thumbs/<baum>/` (z. B. max. 360×480 px).
3. **Quellenseiten:** pro Foto `content/sources/<baum>/IMG_xxxx.md` mit `id`, `tree`, `file`, `image: "<baum>/IMG_xxxx.jpg"`, `title`, `readability`, `people`.
4. **Personen:** pro Person `content/people/<id>.md` mit `tree: "<baum>"` (Felder wie bei den Leitner-Personen). IDs global eindeutig, z. B. `p-vorname-nachname-geburtsjahr`.
5. **Verknüpfen mit bestehenden Personen:** einfach die `id` der vorhandenen Person in `parents`, `children`, `partners` oder `siblings` eintragen – **auf beiden Seiten** (also auch in der bestehenden Datei die Gegenrichtung ergänzen). Für lockere Beziehungen `related: [{ id: "...", label: "Cousin" }]`.
6. `npm test` und `npm run build` lokal ausführen; die Tests melden tote Links, einseitige Beziehungen und fehlende Bilder.
7. Committen und auf `main` pushen – die Seite aktualisiert sich automatisch.

## Lokal starten

```bash
npm ci
npm run dev   # Entwicklung
npm test      # Integritätstests
npm run build # statische Seite nach dist/
```

## Hinweise zur Erfassung

Die Daten wurden aus den abfotografierten Seiten der Chronik übernommen, ohne Ergänzungen. Unsichere oder schwer lesbare Stellen sind im Text markiert (z. B. „[unsicher: …]“), Datumsabweichungen zwischen Vorlagen sind in [content/trees/leitner.md](content/trees/leitner.md) beschrieben. Felder ohne Angabe in der Chronik bleiben leer (`null`).
