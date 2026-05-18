# AppForge — Online stellen ohne Stripe
# Ziel: Alles live testen. Kostenlos. Stripe kommt später.

---

## WAS DU BRAUCHST (alles kostenlos)
- Mac oder Windows-PC
- Chrome Browser
- GitHub-Account: github.com (kostenlos)
- Kreditkarte für Stripe kommt SPÄTER — jetzt noch nicht nötig

---

## SCHRITT 1: Node.js installieren (5 Minuten)

1. Gehe zu **nodejs.org**
2. Klicke auf den grünen Button "LTS" (nicht Current)
3. Installer herunterladen und ausführen
4. Alles mit "Next" bestätigen

Prüfen ob es funktioniert hat:
Mac: Spotlight (Cmd+Leertaste) → "Terminal" → öffnen
Windows: Start → "cmd" → öffnen

```
node --version
```
Muss erscheinen: `v20.x.x` oder höher. Wenn ja → weiter.

---

## SCHRITT 2: GitHub Repository (10 Minuten)

1. Gehe zu **github.com**
2. Oben rechts: "+ New repository"
3. Repository name: `appforge`
4. Wähle **Private**
5. Klicke "Create repository"

Jetzt den Code hochladen. Im Terminal:

```bash
# Mac: ersetze den Pfad mit dem Ort deines entpackten ZIP
cd ~/Downloads/appforge

# Windows:
# cd C:\Users\DeinName\Downloads\appforge

git init
git add .
git commit -m "AppForge v1"
git remote add origin https://github.com/DEIN-GITHUB-USERNAME/appforge.git
git branch -M main
git push -u origin main
```

GitHub fragt nach deinem Passwort:
- Username: dein GitHub-Username
- Password: kein normales Passwort! Du brauchst einen Token.
  - GitHub → oben rechts Profilbild → Settings
  - Ganz unten: "Developer settings"
  - "Personal access tokens" → "Tokens (classic)"
  - "Generate new token (classic)"
  - Note: "appforge", Expiration: 90 days
  - Haken bei: **repo**
  - "Generate token" → den Token kopieren (nur einmal sichtbar!)
  - Als Passwort beim git push verwenden

✅ Fertig wenn: github.com/DEIN-USERNAME/appforge deinen Code zeigt

---

## SCHRITT 3: Supabase (20 Minuten)

Supabase ist deine Datenbank. Alle Kunden, Bestellungen etc. landen hier.

### 3.1 Account erstellen
1. Gehe zu **supabase.com**
2. "Start your project" → mit GitHub einloggen (einfachster Weg)

### 3.2 Neues Projekt
1. "New project"
2. Name: `appforge`
3. Database Password: wähle ein Passwort → **sofort notieren**
4. Region: **Frankfurt (eu-central-1)** ← wichtig für DSGVO
5. "Create new project"
6. Warten bis der Ladebalken fertig ist (~2 Minuten)

### 3.3 Datenbank einrichten
1. Links in der Seitenleiste: klicke auf **"SQL Editor"** (das "<>" Symbol)
2. Öffne auf deinem Computer die Datei:
   `appforge/platform/supabase/schema.sql`
3. Öffne sie mit TextEdit (Mac) oder Notepad (Windows)
4. Alles auswählen: Cmd+A (Mac) oder Strg+A (Windows)
5. Kopieren: Cmd+C oder Strg+C
6. Im Supabase SQL Editor: in das große leere Feld klicken
7. Einfügen: Cmd+V oder Strg+V
8. Den grünen "Run" Button klicken (oder Strg+Enter)

Du siehst unten: `Production Schema v3 OK ✅`

Falls Fehler: nochmal versuchen — manchmal braucht es 2 Versuche.

### 3.4 Deine Keys kopieren
1. Links: Zahnrad-Symbol → "Project Settings"
2. Klicke auf "API"
3. Notiere diese 3 Werte in einer Textdatei:

```
Project URL:   https://XXXXXXXXXXXXXXXX.supabase.co
anon key:      eyJhbGciO...  (langer Text)
service_role:  eyJhbGciO...  (anderer langer Text) ← GEHEIM!
```

Die "Reference ID" findest du oben auf der gleichen Seite (kurze ID, z.B. "abcdefghij")

### 3.5 Storage einrichten
1. Links: "Storage" (Eimer-Symbol)
2. Du siehst den Bucket "appforge" — wenn ja, perfekt
3. Falls nicht: "New bucket" → Name: `appforge` → Public: ✅ → Create

✅ Fertig wenn: du 3 Werte notiert hast und Schema-SQL erfolgreich war

---

## SCHRITT 4: Resend (E-Mails) — 5 Minuten

Ohne Resend bekommst du keine Welcome-E-Mails. Für Tests reicht der Free Plan.

1. Gehe zu **resend.com**
2. "Get started" → Registrieren
3. E-Mail bestätigen
4. Links: "API Keys" → "Create API Key"
5. Name: `appforge` → "Add"
6. Den Key kopieren: `re_xxxxxxxx` ← nur einmal sichtbar!

✅ Fertig wenn: du deinen `re_...` Key hast

---

## SCHRITT 5: Supabase CLI installieren (10 Minuten)

Die Supabase CLI ist ein Programm fürs Terminal mit dem du die Edge Functions deployst.

Im Terminal:
```bash
npm install -g supabase
```

Einloggen:
```bash
supabase login
```
Es öffnet sich ein Browser-Fenster → "Authorize" klicken.

Projekt verknüpfen:
```bash
cd ~/Downloads/appforge/platform
supabase link --project-ref DEINE-REFERENCE-ID
```
(Die Reference ID = die kurze ID aus Supabase → Project Settings)

Es fragt nach deinem Datenbankpasswort → das von Schritt 3.2 eingeben.

---

## SCHRITT 6: Edge Functions konfigurieren und deployen (15 Minuten)

### 6.1 Secrets setzen

Ersetze die Werte mit deinen echten Keys:

```bash
supabase secrets set RESEND_API_KEY=re_dein_key_hier
supabase secrets set FROM_EMAIL=AppForge <noreply@deinedomain.de>
supabase secrets set APP_BASE_URL=https://deine-marketplace-url.vercel.app
supabase secrets set MASTER_ADMIN_TOKEN=dein_sicherer_token_32_zeichen
```

Für den MASTER_ADMIN_TOKEN — führe das aus um einen sicheren Token zu generieren:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Das Ergebnis kopieren und als MASTER_ADMIN_TOKEN setzen. **Sofort notieren!**

Stripe kommt später — für jetzt diese Platzhalter setzen damit die Functions starten:
```bash
supabase secrets set STRIPE_SECRET_KEY=sk_test_placeholder
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_placeholder
```

### 6.2 Alle 12 Functions deployen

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
supabase functions deploy crm-automations
supabase functions deploy send-reminders
```

Prüfen:
```bash
supabase functions list
```
Alle 12 müssen **ACTIVE** anzeigen.

✅ Fertig wenn: alle 12 Functions ACTIVE sind

---

## SCHRITT 7: Vercel — Alle Apps deployen (30 Minuten)

Vercel hostet deine Apps kostenlos.

### 7.1 Account erstellen
1. Gehe zu **vercel.com**
2. "Sign Up" → "Continue with GitHub"

### 7.2 Für jede App ein Projekt anlegen

Klicke "Add New... → Project" → wähle dein `appforge` Repository.

Du musst 12 Projekte anlegen. Bei jedem:
- **Root Directory** anpassen (siehe Tabelle unten)
- **Environment Variables** eintragen

Bei jedem Projekt diese Environment Variables hinzufügen:
```
VITE_SUPABASE_URL      = https://DEIN-PROJEKT.supabase.co
VITE_SUPABASE_ANON_KEY = dein-anon-key
```

| Projekt-Name | Root Directory |
|---|---|
| appforge-marketplace | `marketplace` |
| appforge-onboarding | `onboarding` |
| appforge-router | `router` |
| appforge-delivery | `apps/delivery` |
| appforge-events | `apps/events` |
| appforge-booking | `apps/booking` |
| appforge-table | `apps/table` |
| appforge-menu | `apps/menu` |
| appforge-loyalty | `apps/loyalty` |
| appforge-shop | `apps/shop` |
| appforge-fitness | `apps/fitness` |
| appforge-crm | `apps/crm` |

Nach dem Deploy jeder App: notiere die URL (z.B. `https://appforge-delivery.vercel.app`)

### 7.3 Router mit allen URLs konfigurieren

Gehe in Vercel zum **appforge-router** Projekt:
Settings → Environment Variables → diese hinzufügen:

```
VITE_APP_DELIVERY_URL  = https://appforge-delivery.vercel.app
VITE_APP_EVENTS_URL    = https://appforge-events.vercel.app
VITE_APP_BOOKING_URL   = https://appforge-booking.vercel.app
VITE_APP_TABLE_URL     = https://appforge-table.vercel.app
VITE_APP_MENU_URL      = https://appforge-menu.vercel.app
VITE_APP_LOYALTY_URL   = https://appforge-loyalty.vercel.app
VITE_APP_SHOP_URL      = https://appforge-shop.vercel.app
VITE_APP_FITNESS_URL   = https://appforge-fitness.vercel.app
VITE_APP_CRM_URL       = https://appforge-crm.vercel.app
VITE_MARKETPLACE_URL   = https://appforge-marketplace.vercel.app
```

Dann: Deployments → "Redeploy" klicken damit die neuen Variables aktiv werden.

### 7.4 Master Admin konfigurieren

Supabase URL und Keys auch beim Master Admin Projekt eintragen:
```
VITE_SUPABASE_URL      = https://DEIN-PROJEKT.supabase.co
VITE_SUPABASE_ANON_KEY = dein-anon-key
VITE_MASTER_TOKEN      = dein-master-admin-token
VITE_MASTER_PIN        = 1234
```

✅ Fertig wenn: alle 12 Projekte grün sind in Vercel

---

## SCHRITT 8: Ersten Test-Tenant manuell anlegen

Da Stripe noch nicht aktiv ist, legen wir einen Tenant direkt in der Datenbank an.

### 8.1 Supabase → SQL Editor

```sql
-- Test-Tenant für Delivery anlegen
SELECT create_tenant_with_defaults(
  'delivery',
  'Test Restaurant',
  'test',
  'deine@email.de',
  '#e8420a'
);

-- Demo-Daten einfügen
SELECT insert_demo_data(
  (SELECT id FROM tenants WHERE slug = 'test')
);
```

### 8.2 Admin-User anlegen

1. Supabase → "Authentication" (Schloss-Symbol)
2. "Users" → "Add user" → "Create new user"
3. Email: `deine@email.de` (gleiche wie oben)
4. Password: `Test1234!`
5. **Auto Confirm User: aktivieren** ← wichtig!
6. "Create user"

Admin mit Tenant verknüpfen:
```sql
UPDATE tenants
SET admin_user_id = (
  SELECT id FROM auth.users WHERE email = 'deine@email.de'
)
WHERE slug = 'test';
```

### 8.3 App aufrufen

**Kunden-App:**
```
https://appforge-delivery.vercel.app?slug=test
```

**Admin:**
```
https://appforge-delivery.vercel.app/admin?slug=test
```
Login: `deine@email.de` / `Test1234!`

---

## SCHRITT 9: Alle Apps testen

Lege für jede App einen Tenant an:

```sql
SELECT create_tenant_with_defaults('events',  'Test Club',      'test-events',  'deine@email.de', '#7c3aed');
SELECT create_tenant_with_defaults('booking', 'Test Salon',     'test-booking', 'deine@email.de', '#0891b2');
SELECT create_tenant_with_defaults('table',   'Test Ristorante','test-table',   'deine@email.de', '#059669');
SELECT create_tenant_with_defaults('menu',    'Test Karte',     'test-menu',    'deine@email.de', '#d97706');
SELECT create_tenant_with_defaults('loyalty', 'Test Cafe',      'test-loyalty', 'deine@email.de', '#f59e0b');
SELECT create_tenant_with_defaults('shop',    'Test Shop',      'test-shop',    'deine@email.de', '#db2777');
SELECT create_tenant_with_defaults('fitness', 'Test Studio',    'test-fitness', 'deine@email.de', '#6d28d9');
SELECT create_tenant_with_defaults('crm',     'Test CRM',       'test-crm',     'deine@email.de', '#7c3aed');
```

Alle Apps aufrufen mit `?slug=test-events` etc.

---

## SCHRITT 10: Master Admin lokal starten

```bash
cd ~/Downloads/appforge/master-admin
```

Erstelle eine Datei `.env` (mit TextEdit oder Notepad):
```
VITE_SUPABASE_URL=https://DEIN-PROJEKT.supabase.co
VITE_SUPABASE_ANON_KEY=dein-anon-key
VITE_MASTER_TOKEN=dein-master-admin-token
VITE_MASTER_PIN=1234
```

Dann:
```bash
npm install
npm run dev
```

Öffne: **http://localhost:6000**
PIN eingeben → du siehst alle deine Test-Tenants.

---

## SCHRITT 11: Wenn Stripe dazukommt

Wenn du Stripe einrichten willst (nach den Tests):

1. dashboard.stripe.com → Testmodus AN lassen
2. Developers → API keys → Secret Key kopieren
3. Developers → Webhooks → Add endpoint:
   URL: `https://DEIN-PROJEKT.supabase.co/functions/v1/stripe-webhook`
   Events: `checkout.session.completed`, `invoice.payment_failed`, `customer.subscription.deleted`
4. Signing secret kopieren

Dann:
```bash
supabase secrets set STRIPE_SECRET_KEY=sk_test_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
```

Functions neu deployen:
```bash
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook
```

Testkarte: `4242 4242 4242 4242` / Datum: 12/30 / CVC: 123

---

## PROBLEME UND LÖSUNGEN

**"Seite lädt nicht"**
→ F12 → Console → Fehlermeldung lesen
→ Meist: falscher SUPABASE_URL oder ANON_KEY in Vercel

**"Login funktioniert nicht"**
→ Supabase → Authentication → Users → User vorhanden?
→ "Auto Confirm" war aktiviert beim Anlegen?

**"Daten erscheinen nicht"**
→ SQL ausführen: `SELECT * FROM tenants WHERE slug = 'test';`
→ status muss "active" sein

**"E-Mail kommt nicht an"**
→ RESEND_API_KEY gesetzt?
→ Supabase → Edge Functions → send-notification → Logs prüfen

**"npm: command not found"**
→ Node.js nochmal installieren (nodejs.org)

---

## DEINE LINKS AUF EINEN BLICK

Nach dem Setup notiere alles hier:

```
Marketplace:  https://appforge-marketplace.vercel.app
Test Delivery: https://appforge-delivery.vercel.app?slug=test
Test Admin:   https://appforge-delivery.vercel.app/admin?slug=test
Master Admin: http://localhost:6000 (lokal)
Supabase:     https://supabase.com/dashboard
```
