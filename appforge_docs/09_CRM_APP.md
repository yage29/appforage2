# 🧠 CRM & Kunden — Produktdokumentation

## Was ist das CRM?

Dein Kundenbuch — digital, automatisch, intelligent. Du weißt immer wer deine Kunden sind, was sie ausgeben und wann du sie zurückholst.

---

## Für wen?
- Alle Betriebe die Stammkunden haben
- Restaurants, Salons, Studios, Shops
- Besonders wertvoll in Kombination mit anderen AppForge-Apps

---

## Was das CRM kann

**Kundenverwaltung:**
- Kunden anlegen mit Name, E-Mail, Telefon, Geburtstag, Stadt
- Tags frei definieren (z.B. "Stammkunde", "VIP", "Newsletter")
- Status: Aktiv, Inaktiv, VIP, Gesperrt
- Gesamtumsatz und Besuche werden automatisch gezählt

**Aktivitäten-Timeline:**
- Jeden Kontakt dokumentieren: Besuch, Kauf (mit Betrag), Anruf, E-Mail, Notiz
- Chronologische Geschichte pro Kunde
- Umsatz wird bei Kauf-Aktivität automatisch addiert

**Kampagnen:**
- E-Mail-Kampagne erstellen mit Betreff und Text
- Zielgruppe wählen: alle Kunden, nur Aktive, nur VIP, nur Inaktive
- Kampagne senden → geht an alle Kunden im Segment
- Als Entwurf speichern und später senden

**Statistik:**
- Top-Kunden nach Umsatz

---

## Was automatisch passiert

Täglich um 9 Uhr morgens:

**Geburtstags-E-Mails:**
Alle Kunden die heute Geburtstag haben bekommen automatisch eine E-Mail von dir.
(Voraussetzung: Supabase Pro für Cron Jobs)

**Wiederkehr-E-Mails:**
Kunden die 30+ Tage nicht mehr da waren bekommen automatisch eine E-Mail.
Du musst nichts tun — läuft von alleine.

---

## Anleitung: Ersten Kunden anlegen

1. Admin öffnen
2. "+ Neuer Kunde"
3. Name, E-Mail, Telefon eintragen
4. Tags hinzufügen: z.B. "Stammkunde"
5. Geburtstag eintragen → ab jetzt bekommt er automatisch Geburtstags-E-Mails

---

## Anleitung: Kampagne senden

1. Tab "Kampagnen" → "+ Neue Kampagne"
2. Name: "Sommer-Aktion 2025"
3. Betreff: "Exklusiv für dich: 20% Rabatt diese Woche"
4. Nachricht schreiben
5. Zielgruppe: "Aktive Kunden"
6. "Speichern" → dann "📤 Senden"
7. E-Mails werden an alle ausgewählt Kunden gesendet

---

## Häufige Fragen

**Wie kommen Kunden ins CRM?**
Du trägst sie manuell ein oder sie kommen automatisch wenn andere AppForge-Apps genutzt werden.

**Kann ich Kunden aus anderen Apps importieren?**
Aktuell manuell. Automatischer Import aus Delivery, Booking etc. kommt in Kürze.
