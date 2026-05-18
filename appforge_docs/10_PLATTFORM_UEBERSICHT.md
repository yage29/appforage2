# ⚡ AppForge — Plattform-Übersicht

## Was ist AppForge?

AppForge ist eine White-Label SaaS-Plattform. Du verkaufst fertige Business-Apps an lokale Unternehmer. Jeder Kunde bekommt sofort seine eigene App unter seiner Subdomain — vollautomatisch nach dem Kauf.

---

## 9 Apps auf einen Blick

| App | Zielkunde | Monatlich |
|-----|-----------|-----------|
| 🛵 Liefer-App | Restaurant, Lieferdienst | ab 29€ |
| 🎭 Event-App | Club, Veranstalter | ab 49€ |
| 📅 Buchungs-App | Salon, Coach, Therapeut | ab 39€ |
| 🍽️ Tischreservierung | Restaurant, Café | ab 19€ |
| 📱 Digitale Speisekarte | Restaurant, Hotel | ab 14€ |
| ⭐ Treue-App | Café, Einzelhandel | ab 24€ |
| 🛒 Online-Shop | Lokaler Händler | ab 59€ |
| 💪 Fitness-App | Studio, Trainer | ab 44€ |
| 🧠 CRM & Kunden | Alle Betriebe | ab 59€ |

---

## Was nach dem Kauf automatisch passiert

1. Kunde kauft auf deinem Marketplace
2. Stripe verarbeitet die Zahlung
3. Subdomain wird automatisch aktiviert (z.B. `bella-italia.appforge.de`)
4. Admin-Account wird angelegt
5. Welcome-E-Mail mit Zugangsdaten wird gesendet
6. App ist sofort nutzbar

Du musst nichts manuell tun.

---

## Was du als Betreiber bekommst

**Master Admin** (lokal, nur für dich):
- Alle Kunden auf einen Blick
- Monatlicher Umsatz (MRR)
- Tenants aktivieren, sperren, löschen
- Neue Apps manuell anlegen

**Health Check:**
- Systemstatus von Datenbank, Stripe, E-Mail
- Notification-Queue-Status

**DSGVO:**
- Datenexport auf Knopfdruck
- Datenlöschung auf Knopfdruck

---

## Kosten für dich als Betreiber

| Service | Kosten |
|---------|--------|
| GitHub | 0€ |
| Supabase Free | 0€ (bis 500 MB DB) |
| Supabase Pro | 25$/Monat (für Cron Jobs) |
| Vercel | 0€ |
| Cloudflare | 0€ |
| Resend | 0€ (bis 3.000 E-Mails/Monat) |
| Domain | ~10€/Jahr |
| Stripe | 1,5% + 0,25€ pro Zahlung |

**Ab wann rentabel:** Bereits ab 2-3 Kunden deckt sich Supabase Pro.

---

## Technischer Stack

- **Frontend:** React + Vite (alle Apps)
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Zahlungen:** Stripe Hosted Checkout
- **E-Mails:** Resend mit HTML-Templates
- **Hosting:** Vercel (Frontend) + Supabase (Backend)
- **DNS/CDN:** Cloudflare
