# AppForge — Vollständige Test-Anleitung
# Jede Funktion, jeden Kauf, alles realistisch — 0€ Kosten

---

## VORAUSSETZUNG
- Setup-Anleitung komplett durchgeführt
- Test-Tenant "test" existiert (Schritt 8 der Setup-Anleitung)
- Delivery App läuft unter: dein-delivery.vercel.app?slug=test

---

## Test-Kreditkarte (Stripe Testmodus — kostet nichts!)

Verwende immer diese Testdaten bei Stripe-Zahlungen:
```
Kartennummer: 4242 4242 4242 4242
Ablaufdatum:  beliebig in der Zukunft (z.B. 12/30)
CVC:          beliebig (z.B. 123)
PLZ:          beliebig (z.B. 12345)
```

Für fehlgeschlagene Zahlung:
```
Kartennummer: 4000 0000 0000 0002
```

---

## TEST-BLOCK 1: DELIVERY APP (30-45 Minuten)

### T1.1 Kunden-App öffnen
**URL:** `https://dein-delivery.vercel.app?slug=test` oder `test.deinedomain.de`

**Prüfen:**
- [ ] App lädt ohne Fehler
- [ ] Restaurant-Name "Test Restaurant" erscheint
- [ ] Demo-Gerichte (Pizza, Pasta) sind sichtbar
- [ ] "Geöffnet" Status erscheint (abhängig von Uhrzeit)
- [ ] Cookie Banner erscheint beim ersten Besuch
- [ ] Cookie Banner verschwindet nach Klick

### T1.2 Bestellung aufgeben
1. Klicke auf ein Gericht → Warenkorb-Button (+)
2. Füge mindestens 2 verschiedene Gerichte hinzu
3. Klicke auf den Warenkorb-Banner unten
4. Prüfe: Zwischensumme, Liefergebühr, Gesamt stimmen
5. Gib einen Rabattcode ein: `WELCOME10` → muss 10% abziehen
6. Klicke "Zur Bestellung"
7. Fülle aus:
   - Name: Max Mustermann
   - E-Mail: deine-email@gmail.com (eine die du prüfen kannst)
   - Telefon: +49 171 1234567
   - Straße: Musterstraße 12
   - PLZ: 70173 (Stuttgart)
   - Stadt: Stuttgart
8. Zahlung: "Bar bei Lieferung" wählen
9. "Jetzt bestellen" klicken

**Prüfen:**
- [ ] Tracking-Screen erscheint mit Status "Bestätigt"
- [ ] Bestellnummer erscheint
- [ ] Lieferzeit wird angezeigt

### T1.3 Admin-Dashboard prüfen
**URL:** `/admin?slug=test` (oder `/admin` mit Domain)
**Login:** admin@test.de / Test1234!

**Übersicht Tab:**
- [ ] Neue Bestellung erscheint SOFORT (Realtime!)
- [ ] Bestellnummer stimmt mit Kunden-Screen überein
- [ ] Status: "Ausstehend"
- [ ] Umsatz wird angezeigt

**Bestellungen Tab:**
- [ ] Bestellung ist sichtbar mit allen Details
- [ ] Klicke "✓ Annehmen" → Status wechselt zu "Bestätigt"
- [ ] Auf Kunden-Screen: Status aktualisiert sich automatisch!
- [ ] Klicke "▶ Zubereitung starten"
- [ ] Klicke "✓ Fertig zum Abholen"
- [ ] Klicke "🛵 Abgeholt" → Fahrer-Zustand
- [ ] Klicke "✅ Geliefert"
- [ ] Kunden-Screen zeigt "Geliefert! 🎉"

### T1.4 Küchenmodus testen
- [ ] Klicke oben rechts auf "🍳 Küchenmodus"
- [ ] Neue Bestellung erscheint als große Karte
- [ ] Countdown zeigt wie lange die Bestellung wartet
- [ ] Zurück zur normalen Ansicht klicken

### T1.5 Fahrer-App testen
**URL:** `/driver?slug=test`

Zuerst Fahrer anlegen: Admin → Lieferung Tab → "+ Fahrer anlegen"
- Name: Marco Fahrer
- Benutzername: marco
- Passwort: fahrer123

Fahrer-Login:
- [ ] Login funktioniert mit marco / fahrer123
- [ ] "Online gehen" Toggle
- [ ] Aktive Bestellung erscheint mit Kundenadresse
- [ ] Navigation öffnen Button funktioniert

### T1.6 Menü verwalten
Admin → Speisekarte Tab:
- [ ] "+ Kategorie" erstellen: "Desserts"
- [ ] "+ Gericht" hinzufügen: "Tiramisu", 5.50€, Kategorie Desserts
- [ ] Auf Kunden-App prüfen: Tiramisu erscheint
- [ ] Gericht bearbeiten: Preis auf 6.00€ ändern
- [ ] Auf Kunden-App: Preis ist aktualisiert (evtl. Seite neuladen)

### T1.7 Einstellungen testen
Admin → Einstellungen Tab:
- [ ] Restaurant-Name ändern → auf Kunden-App prüfen
- [ ] Hauptfarbe ändern → Farbe der Buttons ändert sich
- [ ] Öffnungszeiten: Montag auf "Zu" setzen → Montag erscheint als geschlossen
- [ ] Logo hochladen (beliebiges Bild) → erscheint oben

### T1.8 Aktionen/Rabattcodes
Admin → Aktionen Tab:
- [ ] Neuen Code erstellen: Code "PIZZA20", 20% Rabatt, Mind. 15€
- [ ] Auf Kunden-App testen: Code eingeben → Rabatt wird abgezogen
- [ ] Code pausieren → Code funktioniert nicht mehr

### T1.9 Bewertungen
- Bestellung durch komplett (bis "Geliefert")
- Bewertungs-Screen erscheint automatisch
- [ ] 5 Sterne + Kommentar abgeben
- [ ] Admin → Bewertungen Tab → Bewertung erscheint
- [ ] Antworten: "Danke!" eingeben → erscheint unter der Bewertung

---

## TEST-BLOCK 2: MARKETPLACE & AUTOMATISCHER KAUF (20 Minuten)

### T2.1 Marketplace aufrufen
**URL:** `https://dein-marketplace.vercel.app`

**Prüfen:**
- [ ] Alle 9 Produkte erscheinen
- [ ] Preise sind korrekt angezeigt
- [ ] "Wie es funktioniert" Abschnitt sichtbar
- [ ] FAQ funktioniert (Fragen klappen auf/zu)
- [ ] Impressum, Datenschutz, AGB Links öffnen Modals

### T2.2 Echten Kauf durchführen (Testmodus!)
1. Klicke auf "Liefer-App" → "Jetzt einrichten →"
2. Kaufmodal erscheint:
   - Name: Test Käufer
   - E-Mail: deine-email@test.de (andere als admin@test.de!)
   - Firmenname: Bella Italia
   - Slug wird automatisch: bella-italia
3. Klicke "💳 Jetzt kaufen"

**Prüfen:**
- [ ] Du wirst zu Stripe weitergeleitet
- [ ] Stripe-Formular erscheint

4. Stripe-Formular ausfüllen mit Testkarte:
   - `4242 4242 4242 4242`
   - Datum: 12/30
   - CVC: 123
5. "Bezahlen" klicken

**Prüfen nach Zahlung:**
- [ ] Du wirst zu Onboarding weitergeleitet (oder Success-Seite)
- [ ] In Supabase → Tenants: Neuer Tenant "bella-italia" erscheint
- [ ] Status: "active"
- [ ] E-Mail kommt an (prüfe dein Postfach)

### T2.3 Stripe Webhook prüfen
1. Gehe zu Stripe → Developers → Webhooks → dein Endpoint
2. Klicke auf den Endpoint → "Webhook events"
- [ ] `checkout.session.completed` erscheint mit Status 200
- [ ] Kein Fehler

### T2.4 Neuen Tenant aufrufen
**URL:** `https://dein-delivery.vercel.app?slug=bella-italia`
- [ ] Bella Italia App erscheint (noch leer, kein Menü)
- [ ] Admin-Login funktioniert mit der E-Mail aus dem Kauf

---

## TEST-BLOCK 3: EVENTS APP (15 Minuten)

### T3.1 Test-Tenant für Events anlegen
Supabase → SQL Editor:
```sql
SELECT create_tenant_with_defaults('events', 'Club Muster', 'club-muster', 'events@test.de', '#7c3aed');
UPDATE tenants SET admin_user_id = (SELECT id FROM auth.users WHERE email = 'admin@test.de') WHERE slug = 'club-muster';
```

**URL:** `https://dein-events.vercel.app?slug=club-muster`

### T3.2 Event erstellen (Admin)
Admin-Login → Events Tab → "+ Event erstellen":
- Titel: "Summer Festival 2025"
- Venue: Club Muster
- Stadt: Stuttgart
- Datum: (zukünftiges Datum)
- Ticket-Kategorien:
  - Regular: 15€, 100 Stück
  - VIP: 30€, 20 Stück
- "Event erstellen" klicken

**Prüfen:**
- [ ] Event erscheint in der Liste
- [ ] Status: "Entwurf"
- [ ] "Veröffentlichen" klicken → Status: "Live"

### T3.3 Ticket kaufen (Kunden-App)
**URL:** `https://dein-events.vercel.app?slug=club-muster`
- [ ] Summer Festival erscheint
- [ ] Klicke auf das Event
- [ ] Ticket-Details sind sichtbar
- [ ] "Ticket kaufen" klicken
- [ ] Regular Ticket wählen, 2 Stück
- [ ] Name + E-Mail eingeben
- [ ] Bezahlen

### T3.4 QR-Code Scanner testen
Admin → Scanner Tab:
- [ ] Event auswählen
- [ ] QR-Code aus "Meine Tickets" kopieren
- [ ] In Scanner eingeben → "✓ Ticket prüfen"
- [ ] Ergebnis: "Willkommen, [Name]!"
- [ ] Nochmal scannen → "Bereits eingecheckt"

---

## TEST-BLOCK 4: BOOKING APP (10 Minuten)

Supabase → SQL Editor:
```sql
SELECT create_tenant_with_defaults('booking', 'Beauty Salon', 'beauty-salon', 'admin@test.de', '#0891b2');
```

Admin anlegen, einloggen:
- [ ] Leistung erstellen: "Haarschnitt", 60 Min, 50€
- [ ] Mitarbeiter: "Sarah M."
- [ ] Kunden-App: Termin buchen
- [ ] Admin: Buchung erscheint im Kalender

---

## TEST-BLOCK 5: CRM (10 Minuten)

Supabase → SQL Editor:
```sql
SELECT create_tenant_with_defaults('crm', 'Mein Restaurant CRM', 'mein-crm', 'admin@test.de', '#7c3aed');
```

**URL:** `https://dein-crm.vercel.app?slug=mein-crm`

- [ ] Kunde anlegen: "Max Mustermann", max@gmail.com, Tags: "Stammkunde"
- [ ] Aktivität hinzufügen: Besuch, "Pizza gegessen", 25€
- [ ] Statistik Tab: Max erscheint als Top-Kunde
- [ ] Kampagne erstellen: "Willkommensrabatt", E-Mail, Nachricht schreiben
- [ ] Kampagne als Entwurf speichern

---

## TEST-BLOCK 6: EDGE CASES (Fehlerfälle — 15 Minuten)

### T6.1 Nicht-existierender Slug
**URL:** `test.deinedomain.de` oder Router direkt:
`https://dein-router.vercel.app` mit Host-Header `nichtvorhanden`

Simuliere: Öffne Router-URL mit einem Slug der nicht existiert
- [ ] "App nicht gefunden" erscheint
- [ ] Link zur Marketplace erscheint
- [ ] Kein White-Screen, kein Fehler

### T6.2 Suspended Tenant
Supabase → SQL Editor:
```sql
UPDATE tenants SET status = 'suspended' WHERE slug = 'test';
```
`test.deinedomain.de` aufrufen:
- [ ] "App vorübergehend deaktiviert" erscheint
- [ ] Kontakt-Info erscheint

Rückgängig:
```sql
UPDATE tenants SET status = 'active' WHERE slug = 'test';
```

### T6.3 Fehlerhafte Bestellung
Auf Kunden-App:
- [ ] Bestellung mit leerem Warenkorb → Button deaktiviert
- [ ] Ungültige E-Mail → Fehlermeldung
- [ ] PLZ 99999 (zu weit weg) → "Lieferradius"-Fehlermeldung
- [ ] Mindestbestellwert nicht erreicht → Hinweis erscheint

### T6.4 Stripe Testszenarien
Bezahle mit der Karte die immer fehlschlägt:
```
4000 0000 0000 0002
```
- [ ] Fehlermeldung bei Zahlung erscheint
- [ ] Kein Tenant wird erstellt

### T6.5 Error Boundary testen
Öffne DevTools (F12) → Console:
```javascript
// Simuliere einen JavaScript-Fehler
throw new Error("Test Error")
```
- [ ] Error Boundary fängt den Fehler
- [ ] "Ein Fehler ist aufgetreten" erscheint
- [ ] "Neu laden" Button funktioniert

---

## TEST-BLOCK 7: PERFORMANCE & MONITORING (10 Minuten)

### T7.1 Health Check
Rufe auf: `https://DEIN-PROJEKT.supabase.co/functions/v1/health-check`
(Header: `apikey: dein-anon-key`)

Oder in Supabase → Edge Functions → health-check → "Invoke":
- [ ] Status: "ok"
- [ ] Database: "ok"
- [ ] Stripe: "ok" (wenn Key gesetzt)
- [ ] Resend: "ok" (wenn Key gesetzt)

### T7.2 System Health Log
Supabase → Table Editor → `system_health_log`:
- [ ] Einträge aus den Tests erscheinen
- [ ] Keine "error" Status ohne Erklärung

### T7.3 Notification Log
Supabase → Table Editor → `notification_log`:
- [ ] Welcome-E-Mail Eintrag ist vorhanden
- [ ] Status: "sent"
- [ ] resend_id ist vorhanden

### T7.4 Stripe Events Log
Supabase → Table Editor → `stripe_events_log`:
- [ ] `checkout.session.completed` Event ist vorhanden
- [ ] Status: "completed"
- [ ] Nicht doppelt vorhanden

---

## TEST-BLOCK 8: MASTER ADMIN (5 Minuten)

`http://localhost:6000` (npm run dev im master-admin Ordner)

- [ ] PIN-Login funktioniert
- [ ] Dashboard zeigt alle Tenants
- [ ] MRR wird berechnet
- [ ] Tenant Details: Bella Italia klicken
- [ ] Status auf "suspended" setzen → App ist gesperrt
- [ ] Status auf "active" setzen → App ist wieder erreichbar
- [ ] "App erstellen" Formular ausfüllen → neuer Tenant entsteht

---

## TEST-BLOCK 9: DSGVO (5 Minuten)

### T9.1 Datenlöschung
Supabase → SQL Editor:
```sql
-- Alle Daten von max@gmail.com löschen
SELECT delete_customer_data(
  (SELECT id FROM tenants WHERE slug = 'test'),
  'max@gmail.com'
);
```
- [ ] Gibt "Daten gelöscht für max@gmail.com" zurück
- [ ] Bestellungen sind anonymisiert (nicht gelöscht — Buchführungspflicht)

### T9.2 Datenexport
```sql
SELECT export_customer_data(
  (SELECT id FROM tenants WHERE slug = 'test'),
  'admin@test.de'
);
```
- [ ] JSON-Objekt mit allen Daten erscheint
- [ ] Bestellungen, Buchungen etc. sind enthalten

---

## ABNAHME-CHECKLISTE

Bevor du live gehst, müssen alle Punkte ✅ sein:

**Technisch:**
- [ ] T1.1 bis T1.9 alle bestanden
- [ ] T2.2 Stripe-Kauf funktioniert vollautomatisch
- [ ] T2.3 Webhook ohne Fehler
- [ ] T3.4 QR-Scanner funktioniert
- [ ] T6.1 bis T6.4 Fehlerfälle abgefangen
- [ ] T7.1 Health Check: alle Grün
- [ ] T7.3 Notification Log: E-Mails wurden gesendet

**Business:**
- [ ] Impressum mit echten Daten ausgefüllt
- [ ] Datenschutzerklärung angepasst
- [ ] AGB gelesen und angepasst
- [ ] Stripe auf Live-Modus umgestellt
- [ ] Resend-Domain verifiziert
- [ ] eigene Domain funktioniert

**Erst wenn alles ✅: Live schalten!**

---

## HÄUFIGE PROBLEME & LÖSUNGEN

**Problem:** App lädt nicht / weiße Seite
**Lösung:** Öffne Browser DevTools (F12) → Console → Fehlermeldung lesen. Meist ein falscher Supabase-Key.

**Problem:** Login funktioniert nicht
**Lösung:** Supabase → Authentication → Users → prüfen ob User existiert. "Auto Confirm" muss aktiviert sein.

**Problem:** Bestellungen erscheinen nicht im Admin
**Lösung:** Prüfe ob `tenant_id` im Tenant gesetzt ist. SQL: `SELECT * FROM tenants WHERE slug = 'test';`

**Problem:** E-Mail kommt nicht an
**Lösung:** Supabase → Edge Functions → Logs → send-notification → Fehlermeldung prüfen. RESEND_API_KEY prüfen.

**Problem:** Stripe Webhook schlägt fehl
**Lösung:** Stripe → Webhooks → Endpoint → Events → Fehlermeldung lesen. Meist falscher STRIPE_WEBHOOK_SECRET.

**Problem:** Wildcard-Domain funktioniert nicht
**Lösung:** DNS braucht bis zu 24h. Teste mit: `nslookup test.deinedomain.de` im Terminal.

**Problem:** Supabase Function gibt Fehler
**Lösung:** Supabase → Edge Functions → Logs → jeweilige Function → Logs lesen.
