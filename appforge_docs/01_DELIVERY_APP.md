# 🛵 Liefer-App — Produktdokumentation

## Was ist die Liefer-App?

Ein vollständiges Online-Bestellsystem für Restaurants, Lieferdienste und Imbisse.
Kunden bestellen direkt bei dir — ohne Lieferando, ohne Provision, ohne Mittelsmann.

---

## Für wen ist sie?

- Restaurants mit Lieferservice
- Pizzerien, Burger-Läden, Asia-Restaurants
- Lokale Lieferdienste
- Ghostküchen / Dark Kitchens

---

## Was der Kunde sieht und kann

**Speisekarte:**
- Übersichtliche Kategorien (Vorspeisen, Hauptgerichte, Getränke…)
- Suchfunktion — sofortige Ergebnisse beim Tippen
- Klick auf Gericht → Bild, Beschreibung, Allergene, Preis
- Öffnungszeiten-Status: "Geöffnet" oder "Geschlossen bis 11:00 Uhr"

**Bestellen:**
- Gerichte in Warenkorb legen (+/− Buttons)
- Promo-Code eingeben und einlösen
- Kostenlose Lieferung ab X € wird automatisch angezeigt
- Mindesbestellwert — kann nicht bestellt werden wenn nicht erreicht

**Checkout:**
- Name, E-Mail, Telefon, Lieferadresse eingeben
- PLZ-Prüfung — Liefergebiet wird automatisch validiert
- Zahlung: Bar bei Lieferung oder Kreditkarte (Stripe)

**Nach der Bestellung:**
- Echtzeit-Tracking: Ausstehend → Bestätigt → In Zubereitung → Fertig → Abgeholt → Unterwegs → Geliefert
- GPS-Position des Fahrers auf Karte wenn unterwegs
- Bewertung 1-5 Sterne nach Lieferung

---

## Was du als Betreiber im Admin kannst

**Bestellungen:**
- Neue Bestellungen — Ton-Alarm sobald eine eingeht
- Küchenmodus — großes Display nur für die Küche, zeigt was zu machen ist
- Status durch alle Stufen klicken
- Fahrer zuweisen
- Trinkgeld nachträglich hinzufügen
- Storno mit Bestätigung

**Speisekarte:**
- Gerichte anlegen, bearbeiten, löschen
- Bilder hochladen
- Kategorien erstellen
- Gericht schnell aktivieren/deaktivieren (z.B. wenn ausverkauft)

**Einstellungen:**
- Öffnungszeiten für jeden Wochentag
- Mindestbestellwert
- Liefergebühr
- Lieferradius (PLZ-basiert)
- Durchschnittliche Lieferzeit

**Rabatte:**
- Promo-Codes erstellen (Prozent, Festbetrag, Gratis-Lieferung)
- Codes mit Ablaufdatum und Mindestbestellwert
- Codes pausieren ohne zu löschen

**Bewertungen:**
- Alle Kundenbewertungen sehen
- Auf Bewertungen antworten

**Analytics:**
- Umsatz-Chart der letzten 30 Tage
- Top-Gerichte nach Bestellanzahl

**Fahrerverwaltung:**
- Fahrer anlegen mit eigenem Login
- Fahrer aktivieren/deaktivieren

---

## Was der Fahrer in seiner App kann

- Eigener Login (unabhängig von Supabase Auth)
- Online/Offline Toggle
- GPS-Position wird automatisch übertragen wenn online
- Aktive Bestellungen mit allen Details
- Navigation zu Restaurant und Kunde öffnen
- "Bar kassieren!" Hinweis wenn Barzahlung
- Bestellstatus weiterbewegen: Abgeholt → Unterwegs → Geliefert
- Tagesstatistik

---

## Anleitung: Einrichten nach dem ersten Login

1. Admin öffnen → Tab "Einstellungen"
2. Restaurant-Name, Logo, Hauptfarbe anpassen
3. Öffnungszeiten eintragen
4. Mindestbestellwert und Liefergebühr festlegen
5. Tab "Speisekarte" → Kategorien anlegen (z.B. "Pizza", "Pasta", "Getränke")
6. Gerichte anlegen mit Bild und Preis
7. Tab "Lieferung" → Fahrer anlegen
8. Kunden-Link teilen: `deine-subdomain.appforge.de`

---

## Häufige Fragen

**Wie sehen Kunden meine App?**
Sie rufen `deine-subdomain.appforge.de` auf — funktioniert auf Handy und PC.

**Kostet mich jede Bestellung extra?**
Nein. Nur die monatliche AppForge-Gebühr. Stripe berechnet bei Kartenzahlung 1,5% + 0,25€.

**Was wenn ich außerhalb der Öffnungszeiten bin?**
Die App zeigt automatisch "Geschlossen" — Kunden können keine Bestellung aufgeben.

**Kann ich mehrere Restaurants verwalten?**
Jedes Restaurant hat seine eigene App. Mehrere Apps sind möglich.
