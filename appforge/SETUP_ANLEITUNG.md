# AppForge — Vollständige Setup-Anleitung
# Für Anfänger. Schritt für Schritt. Nur noch Keys eintragen.
# Lies jeden Schritt komplett bevor du klickst.

---

## WAS DU BRAUCHST (alles kostenlos)
- Mac oder Windows PC
- Chrome Browser
- Ein GitHub-Account (kostenlos): github.com
- Das AppForge ZIP entpackt auf deinem Computer

## WAS ES KOSTET
- Supabase: 0€ (Free Tier reicht zum Testen, später 25$/Monat)
- Vercel: 0€ (Free Tier reicht komplett)
- Cloudflare: 0€
- Resend: 0€ (bis 3000 E-Mails/Monat kostenlos)
- Stripe: 0€ (nur Gebühren wenn echte Zahlungen eingehen: 1,5% + 0,25€)
- Domain: ~12€/Jahr (appforge.de oder dein Wunschname)

**Zum Testen zahlst du nichts. Stripe-Testmodus kostet 0€.**

---

## SCHRITT 1: GitHub Repository erstellen

GitHub ist wie ein USB-Stick in der Cloud. Vercel holt den Code von dort.

1. Gehe zu **github.com** → klicke oben rechts auf dein Profilbild → "Your repositories"
2. Klicke auf den grünen Button **"New"**
3. Repository name: `appforge`
4. Stelle sicher: **Private** ist ausgewählt (damit niemand deinen Code sieht)
5. Klicke **"Create repository"**

Jetzt musst du deinen Code hochladen. Öffne das **Terminal** (Mac: Spotlight → "Terminal"):

```bash
# Gehe in den AppForge-Ordner (passe den Pfad an)
cd ~/Downloads/appforge

# Git initialisieren
git init
git add .
git commit -m "AppForge Launch"

# Verbinde mit GitHub (ersetze DEIN-USERNAME mit deinem GitHub-Benutzernamen)
git remote add origin https://github.com/DEIN-USERNAME/appforge.git
git branch -M main
git push -u origin main
```

Falls Git nicht installiert ist: **brew install git** (Mac) oder git-scm.com (Windows)

✅ **Fertig wenn:** du auf github.com/DEIN-USERNAME/appforge deinen Code siehst.

---

## SCHRITT 2: Supabase einrichten (Datenbank)

Supabase ist deine Datenbank. Alle Kunden, Bestellungen, Tenants werden hier gespeichert.

### 2.1 Account erstellen
1. Gehe zu **supabase.com**
2. Klicke **"Start your project"**
3. Registriere dich mit GitHub (einfachster Weg) oder E-Mail
4. Bestätige deine E-Mail falls nötig

### 2.2 Neues Projekt anlegen
1. Klicke **"New project"**
2. Wähle deine Organisation (normalerweise dein Name)
3. **Project name:** `appforge`
4. **Database Password:** Wähle ein sicheres Passwort → **NOTIERE ES IRGENDWO**
5. **Region:** `Frankfurt (eu-central-1)` — wichtig für DSGVO!
6. Klicke **"Create new project"**
7. Warte 2-3 Minuten bis der grüne Balken fertig ist

### 2.3 Schema ausführen
Das Schema erstellt alle Datenbanktabellen.

1. Klicke links in der Seitenleiste auf **"SQL Editor"**
2. Öffne auf deinem Computer die Datei `platform/supabase/schema.sql`
3. Markiere den **gesamten Inhalt** (Cmd+A oder Strg+A)
4. Kopiere ihn (Cmd+C)
5. Klicke im Supabase SQL Editor in das große leere Textfeld
6. Füge ein (Cmd+V)
7. Klicke den grünen Button **"Run"** (oder Strg+Enter)
8. Unten sollte erscheinen: `Production Schema v3 OK ✅`

Falls Fehler erscheinen: Lösche alles im Editor, füge nochmal ein, klicke Run.

### 2.4 API-Keys kopieren
1. Klicke links auf **"Project Settings"** (Zahnrad-Symbol)
2. Klicke auf **"API"**
3. Notiere diese drei Werte (du brauchst sie später überall):

```
Project URL:     https://XXXXXXXXXX.supabase.co
anon public:     eyJhbGciOiJIUzI1NiIsInR5cCI6...
service_role:    eyJhbGciOiJIUzI1NiIsInR5cCI6...
```

⚠️ **WICHTIG:** Der `service_role` Key ist wie ein Generalschlüssel. Gib ihn niemals weiter und committe ihn nie in GitHub!

### 2.5 Storage einrichten
1. Klicke links auf **"Storage"**
2. Du solltest den Bucket `appforge` sehen (wurde vom Schema erstellt)
3. Falls nicht: Klicke "New bucket" → Name: `appforge` → Public: ✅ → Create

✅ **Fertig wenn:** Unten im SQL Editor steht "Production Schema v3 OK ✅"

---

## SCHRITT 3: Stripe einrichten (Zahlungen)

Stripe wickelt alle Zahlungen ab. Testmodus ist kostenlos.

### 3.1 Account erstellen
1. Gehe zu **dashboard.stripe.com**
2. Registriere dich (kostenlos)
3. Bestätige deine E-Mail
4. Du landest im Stripe Dashboard

### 3.2 Im TESTMODUS bleiben!
Oben rechts siehst du einen Schalter **"Test mode"**. 
⚠️ Dieser muss **AN** sein (blau/lila). So kostet dich nichts.

### 3.3 API-Keys kopieren
1. Klicke links auf **"Developers"**
2. Klicke auf **"API keys"**
3. Notiere:
```
Publishable key:  pk_test_...
Secret key:       sk_test_...
```
Beim Secret key: Klicke **"Reveal test key"** um ihn zu sehen.

### 3.4 Webhook einrichten
Der Webhook informiert AppForge wenn jemand bezahlt hat.

1. Klicke links auf **"Developers"** → **"Webhooks"**
2. Klicke **"Add endpoint"**
3. Bei **Endpoint URL** trage ein (ersetze DEIN-PROJEKT mit deiner Supabase Project Ref):
   `https://DEIN-PROJEKT.supabase.co/functions/v1/stripe-webhook`
   
   Die Project Ref findest du in Supabase → Project Settings → oben steht "Reference ID"
   
4. Bei **Events to send** klicke **"Select events"** und wähle:
   - `checkout.session.completed`
   - `invoice.payment_failed`
   - `customer.subscription.deleted`
5. Klicke **"Add endpoint"**
6. Klicke auf den neu erstellten Webhook → **"Signing secret"** → **"Reveal"**
7. Notiere: `whsec_...`

✅ **Fertig wenn:** Webhook erscheint in der Liste mit Status "Enabled"

---

## SCHRITT 4: Resend einrichten (E-Mails)

Resend sendet Welcome-E-Mails und Benachrichtigungen.

### 4.1 Account erstellen
1. Gehe zu **resend.com**
2. Klicke **"Get started"** → Registrieren (kostenlos)
3. Bestätige deine E-Mail

### 4.2 API-Key erstellen
1. Klicke links auf **"API Keys"**
2. Klicke **"Create API Key"**
3. Name: `appforge`
4. Klicke **"Add"**
5. Notiere: `re_...` (erscheint nur einmal!)

### 4.3 Domain verifizieren (optional für Tests, später nötig)
Für Tests funktioniert auch die Resend-Test-Domain. Für echte E-Mails:
1. Klicke auf **"Domains"** → **"Add Domain"**
2. Trage deine Domain ein (z.B. appforge.de)
3. Füge die angezeigten DNS-Einträge bei Cloudflare ein (kommt in Schritt 6)

✅ **Fertig wenn:** Du deinen `re_...` API-Key notiert hast.

---

## SCHRITT 5: Edge Functions deployen

Edge Functions sind kleine Server-Programme die in Supabase laufen.

### 5.1 Supabase CLI installieren
Öffne das Terminal:
```bash
npm install -g supabase
```

Falls npm nicht installiert: Installiere zuerst Node.js von nodejs.org (LTS Version)

### 5.2 Einloggen
```bash
supabase login
```
Es öffnet sich ein Browser-Fenster → Mit deinem Supabase-Account einloggen → Bestätigen.

### 5.3 Projekt verknüpfen
```bash
cd ~/Downloads/appforge/platform
```
Deine Project Reference findest du in Supabase → Project Settings → oben steht "Reference ID" (z.B. `abcdefghij`)

```bash
supabase link --project-ref DEINE-PROJECT-REF
```
Passwort eingeben (das von Schritt 2.2)

### 5.4 Secrets setzen
Ersetze alle Werte mit deinen echten Keys:
```bash
supabase secrets set STRIPE_SECRET_KEY=sk_test_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
supabase secrets set RESEND_API_KEY=re_...
supabase secrets set FROM_EMAIL=AppForge <noreply@appforge.de>
supabase secrets set APP_BASE_URL=https://appforge.de
supabase secrets set MASTER_ADMIN_TOKEN=GeneriereDiesen32ZeichenLangenToken
```

Für den MASTER_ADMIN_TOKEN: Führe das aus um einen sicheren Token zu generieren:
```bash
openssl rand -hex 32
```
Kopiere die Ausgabe und verwende sie.

### 5.5 Alle Functions deployen
```bash
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook
supabase functions deploy create-payment-intent
supabase functions deploy create-tenant
supabase functions deploy send-notification
supabase functions deploy send-welcome-email
supabase functions deploy process-notification-queue
supabase functions deploy master-admin-api
supabase functions deploy dsgvo-handler
supabase functions deploy health-check
```

Überprüfen:
```bash
supabase functions list
```
Alle 10 Functions sollten Status `ACTIVE` haben.

✅ **Fertig wenn:** `supabase functions list` zeigt 10 Functions mit Status ACTIVE

---

## SCHRITT 6: Vercel einrichten (Hosting)

Vercel hostet deine Apps kostenlos. Du brauchst mehrere Projekte (eines pro App).

### 6.1 Account erstellen
1. Gehe zu **vercel.com**
2. Klicke **"Sign Up"** → **"Continue with GitHub"**
3. GitHub-Zugriff erlauben

### 6.2 Router-App deployen (zuerst!)
Der Router leitet Kunden zur richtigen App weiter.

1. Klicke **"New Project"**
2. Wähle dein `appforge` GitHub Repository
3. Bei **"Root Directory"**: klicke **Edit** → trage `router` ein → **Continue**
4. Bei **"Environment Variables"**: 
   - Klicke **"Add"** für jede Variable:
   ```
   VITE_SUPABASE_URL         = https://DEIN-PROJEKT.supabase.co
   VITE_SUPABASE_ANON_KEY    = dein-anon-key
   VITE_MARKETPLACE_URL      = https://DEINE-MARKETPLACE-URL.vercel.app
   ```
   (Die Marketplace-URL kannst du erst nach dem Deploy eintragen — vorerst leer lassen)
5. Klicke **"Deploy"**
6. Notiere die URL: `https://router-xyz.vercel.app`

### 6.3 Alle 9 Apps + Marketplace + Onboarding deployen
Wiederhole Schritt 6.2 für jede App. Dabei nur das Root Directory ändern:

| App | Root Directory | Environment Variables |
|-----|---------------|-----------------------|
| Delivery | `apps/delivery` | SUPABASE_URL + ANON_KEY |
| Events | `apps/events` | SUPABASE_URL + ANON_KEY |
| Booking | `apps/booking` | SUPABASE_URL + ANON_KEY |
| Table | `apps/table` | SUPABASE_URL + ANON_KEY |
| Menu | `apps/menu` | SUPABASE_URL + ANON_KEY |
| Loyalty | `apps/loyalty` | SUPABASE_URL + ANON_KEY |
| Shop | `apps/shop` | SUPABASE_URL + ANON_KEY |
| Fitness | `apps/fitness` | SUPABASE_URL + ANON_KEY |
| CRM | `apps/crm` | SUPABASE_URL + ANON_KEY |
| Marketplace | `marketplace` | SUPABASE_URL + ANON_KEY |
| Onboarding | `onboarding` | SUPABASE_URL + ANON_KEY |

Nach dem Deploy jeder App: Notiere die URL.

### 6.4 Router mit allen App-URLs aktualisieren
Gehe zum Router-Projekt in Vercel → Settings → Environment Variables → Füge hinzu:
```
VITE_APP_DELIVERY_URL  = https://dein-delivery.vercel.app
VITE_APP_EVENTS_URL    = https://dein-events.vercel.app
VITE_APP_BOOKING_URL   = https://dein-booking.vercel.app
VITE_APP_TABLE_URL     = https://dein-table.vercel.app
VITE_APP_MENU_URL      = https://dein-menu.vercel.app
VITE_APP_LOYALTY_URL   = https://dein-loyalty.vercel.app
VITE_APP_SHOP_URL      = https://dein-shop.vercel.app
VITE_APP_FITNESS_URL   = https://dein-fitness.vercel.app
VITE_APP_CRM_URL       = https://dein-crm.vercel.app
VITE_MARKETPLACE_URL   = https://dein-marketplace.vercel.app
```
Dann: Deployments → "Redeploy" klicken.

✅ **Fertig wenn:** Alle 12 Projekte in Vercel sind grün deployed.

---

## SCHRITT 7: Domain und Wildcard-Routing

Ohne eigene Domain kannst du trotzdem testen — überspringe zu Schritt 8.
Mit Domain: `bella-italia.deinedomain.de` funktioniert automatisch für alle Kunden.

### 7.1 Domain kaufen (günstigste Optionen)
- **Cloudflare Registrar**: cloudflare.com → Domain registrieren (günstigster Preis, kein Aufschlag)
- **Namecheap**: namecheap.com (alternativ)
- Beispiel: `appforge.de` kostet ~5-10€/Jahr

### 7.2 Cloudflare einrichten
1. Gehe zu **cloudflare.com** → Registrieren (kostenlos)
2. Klicke **"Add site"** → Deine Domain eingeben → **"Add site"**
3. Wähle den **Free Plan**
4. Cloudflare zeigt dir Nameserver an (z.B. `aria.ns.cloudflare.com`)
5. Bei deinem Domain-Registrar: Trage diese Nameserver ein (dauert 0-24h)

### 7.3 Wildcard DNS-Eintrag
In Cloudflare → DNS → Records → **"Add record"**:
```
Type:    CNAME
Name:    *
Target:  cname.vercel-dns.com
Proxy:   OFF (grauer Wolke-Icon, nicht orange!)
TTL:     Auto
```

Noch einen:
```
Type:    CNAME  
Name:    @
Target:  cname.vercel-dns.com
Proxy:   OFF
```

### 7.4 Wildcard in Vercel aktivieren
1. Gehe zum **Router-Projekt** in Vercel
2. Settings → Domains → **"Add"**
3. Trage ein: `*.deinedomain.de`
4. Vercel zeigt einen TXT-Record → Füge diesen in Cloudflare ein
5. Warte bis Vercel "Valid" anzeigt (grüner Haken)

✅ **Fertig wenn:** `test.deinedomain.de` öffnet den Router (auch wenn noch kein Tenant da ist)

---

## SCHRITT 8: Ersten Test-Tenant erstellen

Ohne Domain: Teste direkt über Vercel-URLs mit ?slug=Parameter.

### 8.1 Test-Tenant über SQL anlegen
Supabase → SQL Editor:

```sql
-- Ersten Test-Tenant anlegen
SELECT create_tenant_with_defaults(
  'delivery',           -- App-Typ
  'Test Restaurant',    -- Name
  'test',               -- Slug (URL: test.deinedomain.de)
  'admin@test.de',      -- Admin E-Mail
  '#e8420a'             -- Hauptfarbe
);

-- Demo-Daten einfügen
SELECT insert_demo_data(
  (SELECT id FROM tenants WHERE slug = 'test')
);
```

### 8.2 Admin-User anlegen
Supabase → Authentication → Users → **"Add user"**:
- Email: `admin@test.de`
- Password: `Test1234!`
- Auto Confirm: ✅ aktivieren
- Klicke **"Create user"**

Dann Admin-User mit Tenant verknüpfen:
```sql
UPDATE tenants 
SET admin_user_id = (SELECT id FROM auth.users WHERE email = 'admin@test.de')
WHERE slug = 'test';
```

### 8.3 App aufrufen
**Mit Domain:** `test.deinedomain.de`
**Ohne Domain:** `https://dein-delivery.vercel.app?slug=test`

**Admin-Panel:**
**Mit Domain:** `test.deinedomain.de/admin`
**Ohne Domain:** `https://dein-delivery.vercel.app/admin?slug=test`

Admin-Login: `admin@test.de` / `Test1234!`

✅ **Fertig wenn:** Du die Kunden-App siehst und dich im Admin einloggen kannst.

---

## SCHRITT 9: Master Admin lokal starten

Der Master Admin zeigt dir alle deine Kunden und Umsätze.

```bash
cd ~/Downloads/appforge/master-admin
cp .env.example .env
```

Öffne `.env` in einem Texteditor (TextEdit auf Mac oder Notepad auf Windows):
```
VITE_SUPABASE_URL=https://DEIN-PROJEKT.supabase.co
VITE_SUPABASE_ANON_KEY=dein-anon-key
VITE_MASTER_TOKEN=dein-32-zeichen-token-von-schritt-5
VITE_MASTER_PIN=1234
```

Dann:
```bash
npm install
npm run dev
```

Öffne: `http://localhost:6000` → PIN eingeben → du siehst alle deine Apps.

---

## SCHRITT 10: Stripe Cron Job (Retry Queue)

Damit fehlgeschlagene E-Mails automatisch wiederholt werden:

Supabase → SQL Editor:
```sql
-- Nur wenn pg_cron verfügbar (Supabase Pro)
-- Für Free Tier: ignorieren, manuell aufrufen

-- SELECT cron.schedule(
--   'process-notifications',
--   '*/5 * * * *',
--   $$SELECT net.http_post(...)$$
-- );

-- Alternative: Einfach täglich manuell aufrufen
-- https://DEIN-PROJEKT.supabase.co/functions/v1/process-notification-queue
```

---

## ZUSAMMENFASSUNG — ALLE KEYS AUF EINEN BLICK

Erstelle eine Datei `meine-keys.txt` (NIEMALS in GitHub hochladen!):

```
=== SUPABASE ===
Project URL:      https://XXXXXXXXXX.supabase.co
Project Ref:      XXXXXXXXXX
Anon Key:         eyJ...
Service Role Key: eyJ... (GEHEIM!)
DB Passwort:      ...

=== STRIPE (Test) ===
Publishable Key:  pk_test_...
Secret Key:       sk_test_... (GEHEIM!)
Webhook Secret:   whsec_...

=== RESEND ===
API Key:          re_... (GEHEIM!)

=== MASTER ADMIN ===
Token:            (32 Zeichen, selbst generiert)
PIN:              (selbst gewählt)

=== VERCEL URLs ===
Router:           https://...vercel.app
Delivery:         https://...vercel.app
Events:           https://...vercel.app
[etc.]

=== DOMAIN ===
Domain:           appforge.de (oder deine)
Cloudflare:       (Zugangsdaten)
```

---

## KOSTEN-ÜBERSICHT

| Service | Free Tier | Wenn du wächst |
|---------|-----------|----------------|
| GitHub | 0€ | 0€ (immer kostenlos) |
| Supabase | 0€ (2 Projekte) | 25$/Monat ab ~500 MB DB |
| Vercel | 0€ (100GB/Monat) | 20$/Monat ab mehr Traffic |
| Cloudflare | 0€ | 0€ (immer kostenlos) |
| Resend | 0€ (3000 E-Mails/Monat) | 20$/Monat ab mehr E-Mails |
| Stripe | 0€ (Testmodus) | 1,5% + 0,25€ pro echter Zahlung |
| Domain | ~5-12€/Jahr | gleich |
| **GESAMT Start** | **~5-12€/Jahr** | |
| **GESAMT mit 50+ Kunden** | | **~50€/Monat** |

**Du zahlst für AppForge selbst NICHTS bis zum ersten echten Kunden.**
