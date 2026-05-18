# GitHub Update — So lädst du den neuen Stand hoch

## Option A: Terminal (einfachste Methode)

### Schritt 1: Alten Ordner löschen, neuen entpacken

Entpacke das neue ZIP (AppForge_SCHEMA_FIXED.zip) auf deinem Computer.
Zum Beispiel nach: `~/Desktop/appforge_neu/`

### Schritt 2: Terminal öffnen

Mac: Cmd+Leertaste → "Terminal"
Windows: Start → "cmd"

### Schritt 3: In den neuen Ordner gehen und hochladen

```bash
cd ~/Desktop/appforge_neu

# Git initialisieren (mit dem bestehenden GitHub Repo verbinden)
git init
git remote add origin https://github.com/DEIN-USERNAME/appforge.git

# Alles hinzufügen und hochladen
git add .
git commit -m "PWA + QR-Code + Schema Fix"
git branch -M main
git push -f origin main
```

Das `-f` (force) überschreibt alles auf GitHub mit deinem neuen Stand.

---

## Option B: Nur die Schema-Datei updaten (wenn du nur den SQL-Fehler lösen willst)

Nur die eine Datei ersetzen:

```bash
cd ~/Desktop/appforge_neu

git init
git remote add origin https://github.com/DEIN-USERNAME/appforge.git
git fetch origin main
git checkout origin/main

# Nur schema.sql kopieren und hochladen
cp platform/supabase/schema.sql /tmp/schema_neu.sql
git checkout main
cp /tmp/schema_neu.sql platform/supabase/schema.sql
git add platform/supabase/schema.sql
git commit -m "Fix: Schema SQL-Fehler behoben"
git push origin main
```

---

## Option C: Ohne Terminal — direkt auf GitHub

1. Gehe zu github.com/DEIN-USERNAME/appforge
2. Navigiere zu: `platform/supabase/schema.sql`
3. Klicke auf den Stift (✏️ Edit)
4. Lösche alles (Strg+A)
5. Öffne auf deinem Computer die neue `schema.sql` aus dem ZIP
6. Kopiere den gesamten Inhalt (Strg+A → Strg+C)
7. Füge auf GitHub ein (Strg+V)
8. Unten: "Commit changes" → "Commit directly to main"

Das reicht um den SQL-Fehler zu beheben.

---

## Danach: Supabase Schema nochmal ausführen

1. Supabase → SQL Editor
2. Inhalt von schema.sql einfügen
3. Run
4. Ganz unten erscheint: `Production Schema v3 OK ✅`

## Danach: Vercel neu deployen

Wenn du Option A oder B genutzt hast (GitHub geändert):
- Vercel deployt automatisch neu (dauert ~1 Minute)
- Alle Apps bekommen automatisch den neuen Stand

Wenn du Option C genutzt hast (nur schema.sql):
- Nur Supabase muss neu ausgeführt werden
- Vercel muss nicht neu deployen (schema.sql wird nicht von Vercel genutzt)

