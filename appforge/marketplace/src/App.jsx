import { useState, useEffect, useRef } from 'react'

// ── PRODUKTE ─────────────────────────────────────────────
const PRODUCTS = [
  {
    id: 'delivery',
    name: 'Liefer-App',
    emoji: '🛵',
    tagline: 'Eigene Bestell-App — ohne Provision an Lieferando',
    desc: 'Kunden bestellen direkt bei dir. Kein Mittelsmann, keine 30% Provision. Du behältst jeden Euro.',
    color: '#e8420a',
    setupPrice: 299,
    monthlyPrice: 29,
    ready: true,
    badge: '⭐ Bestseller',
    features: [
      'Kunden-App (auf iPhone & Android installierbar)',
      'Admin-Dashboard — Bestellungen, Menü, Einstellungen',
      'Fahrer-App mit Live GPS-Tracking',
      'Echtzeit-Bestellungen (kein Refresh nötig)',
      'Stripe Kartenzahlung + Barzahlung',
      'Rabattcodes & Mindestbestellwert',
      'Kundenbewertungen & Antworten',
      'Öffnungszeiten & Lieferradius',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'events',
    name: 'Event-App',
    emoji: '🎭',
    tagline: 'Ticketverkauf wie die Profis — ohne Ticketmaster-Gebühren',
    desc: 'Verkaufe Tickets für deine Events. QR-Code Scanner, Gästeliste, Statistiken — alles in einer App.',
    color: '#7c3aed',
    setupPrice: 499,
    monthlyPrice: 49,
    ready: true,
    badge: '🆕 Neu',
    features: [
      'Event-Feed mit Kategorien',
      'Ticketkauf (Karte, Bar)',
      'QR-Code Tickets im Wallet',
      'QR-Code Scanner für Einlass',
      'Bonus-Punkte für Besucher',
      'Organizer-Dashboard mit Statistiken',
      'Mitarbeiter-Login für Scanner',
      'Echtzeitdaten beim Check-in',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'booking',
    name: 'Buchungs-App',
    emoji: '📅',
    tagline: 'Online-Termine — 24/7 buchbar ohne Telefon',
    desc: 'Kunden buchen Termine online, du verwaltest alles zentral. Für Friseure, Spas, Berater.',
    color: '#0891b2',
    setupPrice: 399,
    monthlyPrice: 39,
    ready: true,
    badge: '',
    features: [
      '5-Schritt Buchungs-Wizard',
      'Mitarbeiter-Auswahl',
      'Freie Zeitslots in Echtzeit',
      'Bestätigungs-E-Mail automatisch',
      'Admin-Kalender-Übersicht',
      'Kunden-Notizen & Anmerkungen',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'table',
    name: 'Tischreservierung',
    emoji: '🍽️',
    tagline: 'Tische online reservieren — kein Telefon mehr',
    desc: 'Gäste reservieren direkt online. Du siehst alle Reservierungen im Dashboard.',
    color: '#059669',
    setupPrice: 199,
    monthlyPrice: 19,
    ready: true,
    badge: '',
    features: [
      'Online-Reservierungsformular',
      'Zeitslots & Personenzahl',
      'Admin-Reservierungsübersicht',
      'Status-Management',
      'Bestätigungs-E-Mail',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'menu',
    name: 'Digitale Speisekarte',
    emoji: '📱',
    tagline: 'QR-Code am Tisch — kein Papier mehr',
    desc: 'Kunden scannen den QR-Code und sehen die aktuelle Speisekarte. Du kannst sie jederzeit ändern.',
    color: '#d97706',
    setupPrice: 149,
    monthlyPrice: 14,
    ready: true,
    badge: '💰 Günstigste',
    features: [
      'Digitale Speisekarte mit Bildern',
      'Kategorien & Allergene',
      'Immer aktuell — Änderungen sofort',
      'QR-Code zum Ausdrucken',
      'Admin zum Verwalten',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'loyalty',
    name: 'Treue-App',
    emoji: '⭐',
    tagline: 'Stempelkarte digital — Kunden kommen öfter zurück',
    desc: 'Digitale Stempelkarte statt Papier. Kunden sammeln Punkte, du gibst Belohnungen.',
    color: '#f59e0b',
    setupPrice: 249,
    monthlyPrice: 24,
    ready: true,
    badge: '',
    features: [
      'Digitale Stempelkarte',
      'Punkte & Belohnungen',
      'Kunden-Statistiken',
      'Kein App Store nötig',
      'Admin-Übersicht',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'shop',
    name: 'Online-Shop',
    emoji: '🛒',
    tagline: 'Eigener Shop — ohne Shopify-Gebühren',
    desc: 'Verkaufe deine Produkte online. Kein Abo bei Shopify, keine Plattformgebühren.',
    color: '#db2777',
    setupPrice: 599,
    monthlyPrice: 49,
    ready: true,
    badge: '',
    features: [
      'Produktkatalog mit Bildern',
      'Warenkorb & Checkout',
      'Stripe Kartenzahlung',
      'Bestellverwaltung',
      'Kategorien & Filter',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'fitness',
    name: 'Fitness-App',
    emoji: '💪',
    tagline: 'Kursbuchung & Mitglieder — alles digital',
    desc: 'Für Fitnessstudios, Yoga-Studios und Trainer. Kurse buchen, Mitglieder verwalten.',
    color: '#6d28d9',
    setupPrice: 449,
    monthlyPrice: 44,
    ready: true,
    badge: '',
    features: [
      'Kursliste & Buchung',
      'Kurs-Kapazitäten',
      'Mitgliederverwaltung',
      'Admin-Dashboard',
      'Buchungs-Bestätigung',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
  {
    id: 'crm',
    name: 'CRM & Kunden',
    emoji: '🧠',
    tagline: 'Dein lokaler Online-CRM & Kunden',
    desc: 'Mehrere Anbieter, eine Plattform. Lokaler CRM & Kunden für deine Region.',
    color: '#be185d',
    setupPrice: 699,
    monthlyPrice: 69,
    ready: true,
    badge: '',
    features: [
      'Multi-Vendor Katalog',
      'Produktkategorien',
      'Suchfunktion',
      'Admin-Dashboard',
      'Eigene Domain oder Subdomain',
    ],
    time: 'App live in 3 Minuten',
  },
]

const FAQS = [
  { q: 'Was bedeutet "App live in 3 Minuten"?', a: 'Nach dem Kauf gibst du deinen Restaurant-/Firmennamen, Logo und Farbe ein. Das war\'s. Deine App läuft sofort unter deiner Subdomain — ohne Code, ohne Technik, ohne Installation.' },
  { q: 'Was ist eine Subdomain?', a: 'Deine App bekommt eine Adresse wie "bella-italia.appforge.de". Alternativ können wir sie auch unter deiner eigenen Domain einrichten (z.B. "bestellen.bella-italia.de") — das kostet einmalig 49€.' },
  { q: 'Brauche ich technische Kenntnisse?', a: 'Nein. Wir richten alles ein. Du brauchst nur einen Browser und dein Handy.' },
  { q: 'Funktioniert die App auch als iPhone-App?', a: 'Ja — Kunden können die App auf dem iPhone installieren (Safari → Teilen → "Zum Homescreen"). Sie sieht aus und fühlt sich an wie eine echte App. Einen App Store Eintrag können wir auf Anfrage für 299€ einmalig einrichten.' },
  { q: 'Was ist der Unterschied zwischen Einmalig und Monatlich?', a: 'Die Einmalzahlung ist die Setup-Gebühr für die Einrichtung deiner persönlichen App. Die monatliche Gebühr deckt Hosting, Datenbank, Updates und Support.' },
  { q: 'Kann ich kündigen?', a: 'Ja, jederzeit mit einem Monat Kündigungsfrist. Keine Mindestlaufzeit.' },
  { q: 'Wie funktioniert die Zahlung der Kunden (in der App)?', a: 'Kunden zahlen per Kreditkarte oder bar. Das Geld geht direkt auf dein Bankkonto — wir nehmen keine Provision. Nur Stripe (Zahlungsanbieter) berechnet 1,5% + 0,25€ pro Transaktion.' },
]

const TESTIMONIALS = [
  { name: 'Marco Ricci', role: 'Bella Italia, Stuttgart', text: 'In 5 Minuten war meine App live. Seitdem bestellen 40% meiner Kunden direkt bei mir — ohne Lieferando-Provision. Das sind 800€ mehr pro Monat.', stars: 5, emoji: '🍕' },
  { name: 'Sarah K.', role: 'Eventmanagerin', text: 'Der QR-Code Scanner beim Einlass ist der Hammer. Kein Chaos mehr, keine langen Schlangen. Ich würde es sofort wieder kaufen.', stars: 5, emoji: '🎭' },
  { name: 'Thomas B.', role: 'Fit & Well Studio', text: 'Meine Kurse sind jetzt immer ausgebucht. Kunden buchen einfach online, ich muss nicht mehr 50 Anrufe am Tag annehmen.', stars: 5, emoji: '💪' },
]

// ── Utility ───────────────────────────────────────────────
const fmt = n => `€ ${Number(n).toLocaleString('de')}`

// ── Komponenten ───────────────────────────────────────────
function Nav({ onContact }) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', h)
    return () => window.removeEventListener('scroll', h)
  }, [])
  return (
    <nav style={{ position:'fixed', top:0, left:0, right:0, zIndex:200, height:64, display:'flex', alignItems:'center', padding:'0 5vw', justifyContent:'space-between', background:scrolled?'rgba(6,6,10,0.96)':'transparent', backdropFilter:scrolled?'blur(20px)':'none', borderBottom:scrolled?'1px solid rgba(255,255,255,0.07)':'none', transition:'all 0.3s' }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer' }} onClick={() => window.scrollTo({top:0, behavior:'smooth'})}>
        <div style={{ width:32, height:32, borderRadius:9, background:'linear-gradient(135deg, #7c3aed, #a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>⚡</div>
        <span style={{ fontSize:18, fontWeight:800, letterSpacing:'-0.03em' }}>AppForge</span>
      </div>
      <div style={{ display:'flex', alignItems:'center', gap:4 }}>
        <a href="#produkte" style={{ color:'rgba(255,255,255,0.55)', fontSize:14, textDecoration:'none', padding:'8px 14px', borderRadius:8 }}>Produkte</a>
        <a href="#preise" style={{ color:'rgba(255,255,255,0.55)', fontSize:14, textDecoration:'none', padding:'8px 14px', borderRadius:8 }}>Preise</a>
        <a href="#faq" style={{ color:'rgba(255,255,255,0.55)', fontSize:14, textDecoration:'none', padding:'8px 14px', borderRadius:8 }}>FAQ</a>
        <button onClick={onContact} style={{ background:'#7c3aed', color:'#fff', border:'none', borderRadius:10, padding:'9px 20px', fontSize:14, fontWeight:700, cursor:'pointer', marginLeft:8 }}>Kontakt</button>
      </div>
    </nav>
  )
}

function Hero({ onStart }) {
  return (
    <section style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:'120px 5vw 80px', position:'relative', overflow:'hidden' }}>
      {/* Glow */}
      <div style={{ position:'absolute', top:'30%', left:'50%', transform:'translate(-50%,-50%)', width:700, height:700, background:'radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%)', pointerEvents:'none' }} />
      <div style={{ maxWidth:800, textAlign:'center', position:'relative', animation:'fadeUp 0.8s ease' }}>
        <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:'rgba(124,58,237,0.15)', border:'1px solid rgba(124,58,237,0.35)', borderRadius:20, padding:'6px 18px', marginBottom:28 }}>
          <div style={{ width:7, height:7, borderRadius:'50%', background:'#34d399', animation:'float 2s infinite' }} />
          <span style={{ fontSize:13, color:'#a78bfa', fontWeight:600 }}>9 Apps — sofort live, keine Technik</span>
        </div>
        <h1 style={{ fontSize:'clamp(38px,6vw,76px)', fontWeight:900, letterSpacing:'-0.04em', lineHeight:1.08, marginBottom:22 }}>
          Deine eigene App.<br />
          <span style={{ background:'linear-gradient(135deg, #7c3aed, #a78bfa, #e8420a)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>
            Live in 3 Minuten.
          </span>
        </h1>
        <p style={{ fontSize:19, color:'rgba(255,255,255,0.55)', lineHeight:1.65, marginBottom:38, maxWidth:560, margin:'0 auto 38px' }}>
          Bestell-App, Event-Tickets, Terminbuchung, Treue-Programm und mehr.
          Kein Code, keine Technik — einfach kaufen, einrichten, fertig.
        </p>
        <div style={{ display:'flex', gap:12, justifyContent:'center', flexWrap:'wrap' }}>
          <button onClick={onStart} style={{ background:'linear-gradient(135deg, #7c3aed, #9333ea)', color:'#fff', border:'none', borderRadius:14, padding:'16px 36px', fontSize:17, fontWeight:700, cursor:'pointer', boxShadow:'0 8px 32px rgba(124,58,237,0.4)' }}>
            Apps entdecken →
          </button>
          <a href="#wie-es-funktioniert" style={{ background:'rgba(255,255,255,0.06)', color:'#f0ede8', border:'1px solid rgba(255,255,255,0.13)', borderRadius:14, padding:'16px 32px', fontSize:17, fontWeight:600, textDecoration:'none', display:'inline-block' }}>
            Wie es funktioniert
          </a>
        </div>
        {/* Stats */}
        <div style={{ display:'flex', justifyContent:'center', gap:48, marginTop:64, flexWrap:'wrap' }}>
          {[['9','Apps verfügbar'],['3 Min','bis live'],['0%','Provision'],['0','Technik nötig']].map(([v,l]) => (
            <div key={l} style={{ textAlign:'center' }}>
              <div style={{ fontSize:30, fontWeight:900, letterSpacing:'-0.03em' }}>{v}</div>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.35)', marginTop:4 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    { n:'01', icon:'🛒', t:'Kaufen', d:'Wähle deine App und zahle einmalig. Die monatliche Hosting-Gebühr startet automatisch.' },
    { n:'02', icon:'✏️', t:'Einrichten', d:'Gib deinen Namen, Logo und Farbe ein. Das dauert 3 Minuten — versprochen.' },
    { n:'03', icon:'🚀', t:'Live gehen', d:'Deine App ist sofort unter deiner Subdomain erreichbar. Kunden können sofort bestellen.' },
    { n:'04', icon:'📱', t:'Installierbar', d:'Kunden können die App auf ihrem iPhone oder Android-Handy installieren — wie eine echte App.' },
  ]
  return (
    <section id="wie-es-funktioniert" style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
      <div style={{ maxWidth:900, margin:'0 auto' }}>
        <h2 style={{ fontSize:'clamp(26px,4vw,44px)', fontWeight:900, textAlign:'center', marginBottom:8, letterSpacing:'-0.03em' }}>So einfach geht's</h2>
        <p style={{ fontSize:16, color:'rgba(255,255,255,0.45)', textAlign:'center', marginBottom:56 }}>Wirklich. Das ist alles.</p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(190px, 1fr))', gap:12 }}>
          {steps.map(s => (
            <div key={s.n} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:20, padding:'28px 22px', textAlign:'center' }}>
              <div style={{ fontSize:11, color:'#7c3aed', fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:12 }}>Schritt {s.n}</div>
              <div style={{ fontSize:40, marginBottom:14 }}>{s.icon}</div>
              <div style={{ fontSize:17, fontWeight:700, marginBottom:8 }}>{s.t}</div>
              <div style={{ fontSize:13, color:'rgba(255,255,255,0.45)', lineHeight:1.6 }}>{s.d}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ProductCard({ product, onBuy }) {
  const [hovered, setHovered] = useState(false)
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{ background:hovered?'rgba(255,255,255,0.05)':'rgba(255,255,255,0.02)', border:`1px solid ${hovered?product.color+'44':'rgba(255,255,255,0.07)'}`, borderRadius:24, overflow:'hidden', display:'flex', flexDirection:'column', transition:'all 0.2s', transform:hovered?'translateY(-4px)':'none', boxShadow:hovered?`0 20px 60px ${product.color}18`:'none' }}>
      {/* Header */}
      <div style={{ background:`linear-gradient(135deg, ${product.color}18, ${product.color}06)`, padding:'26px 26px 20px', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
          <div style={{ width:54, height:54, borderRadius:16, background:`${product.color}22`, border:`1px solid ${product.color}33`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:26 }}>{product.emoji}</div>
          {product.badge && <span style={{ background:`${product.color}22`, color:product.color, fontSize:11, fontWeight:700, padding:'3px 10px', borderRadius:20, border:`1px solid ${product.color}33` }}>{product.badge}</span>}
        </div>
        <h3 style={{ fontSize:20, fontWeight:800, marginBottom:6, letterSpacing:'-0.02em' }}>{product.name}</h3>
        <p style={{ fontSize:13, color:product.color, fontWeight:600, marginBottom:10 }}>{product.tagline}</p>
        <p style={{ fontSize:13, color:'rgba(255,255,255,0.5)', lineHeight:1.6 }}>{product.desc}</p>
      </div>
      {/* Features */}
      <div style={{ padding:'18px 26px', flex:1 }}>
        {product.features.map(f => (
          <div key={f} style={{ display:'flex', gap:8, fontSize:12, color:'rgba(255,255,255,0.6)', lineHeight:1.5, marginBottom:7, alignItems:'flex-start' }}>
            <span style={{ color:product.color, flexShrink:0, marginTop:1 }}>✓</span>
            <span>{f}</span>
          </div>
        ))}
        <div style={{ marginTop:14, fontSize:11, color:'rgba(255,255,255,0.25)', display:'flex', alignItems:'center', gap:6 }}>
          <span>⚡</span><span>{product.time}</span>
        </div>
      </div>
      {/* Preis & CTA */}
      <div style={{ padding:'18px 26px 26px', borderTop:'1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display:'flex', alignItems:'baseline', gap:8, marginBottom:6 }}>
          <span style={{ fontSize:30, fontWeight:900, letterSpacing:'-0.03em' }}>{fmt(product.setupPrice)}</span>
          <span style={{ fontSize:12, color:'rgba(255,255,255,0.35)' }}>einmalig</span>
        </div>
        <div style={{ fontSize:13, color:'rgba(255,255,255,0.4)', marginBottom:16 }}>+ {fmt(product.monthlyPrice)}/Monat Hosting</div>
        <button onClick={() => onBuy(product)} style={{ width:'100%', background:`linear-gradient(135deg, ${product.color}, ${product.color}cc)`, border:'none', borderRadius:13, padding:'14px', fontSize:14, fontWeight:700, color:'#fff', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
          Jetzt einrichten →
        </button>
      </div>
    </div>
  )
}

function Testimonials() {
  return (
    <section style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
      <div style={{ maxWidth:1100, margin:'0 auto' }}>
        <h2 style={{ fontSize:'clamp(26px,4vw,44px)', fontWeight:900, textAlign:'center', marginBottom:8, letterSpacing:'-0.03em' }}>Was unsere Kunden sagen</h2>
        <p style={{ fontSize:16, color:'rgba(255,255,255,0.45)', textAlign:'center', marginBottom:52 }}>Echte Menschen, echte Ergebnisse</p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(280px, 1fr))', gap:20 }}>
          {TESTIMONIALS.map(t => (
            <div key={t.name} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:20, padding:28 }}>
              <div style={{ fontSize:20, marginBottom:14 }}>{'⭐'.repeat(t.stars)}</div>
              <p style={{ fontSize:14, color:'rgba(255,255,255,0.65)', lineHeight:1.7, marginBottom:20, fontStyle:'italic' }}>"{t.text}"</p>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:42, height:42, borderRadius:'50%', background:'rgba(255,255,255,0.07)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20 }}>{t.emoji}</div>
                <div>
                  <div style={{ fontSize:14, fontWeight:700 }}>{t.name}</div>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.35)' }}>{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function FAQ() {
  const [open, setOpen] = useState(null)
  return (
    <section id="faq" style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
      <div style={{ maxWidth:740, margin:'0 auto' }}>
        <h2 style={{ fontSize:'clamp(26px,4vw,44px)', fontWeight:900, textAlign:'center', marginBottom:8, letterSpacing:'-0.03em' }}>Häufige Fragen</h2>
        <p style={{ fontSize:16, color:'rgba(255,255,255,0.45)', textAlign:'center', marginBottom:52 }}>Alles was du wissen musst</p>
        {FAQS.map((faq, i) => (
          <div key={i} style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
            <button onClick={() => setOpen(open === i ? null : i)} style={{ width:'100%', background:'none', border:'none', padding:'20px 0', display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer', gap:16, textAlign:'left', fontFamily:'DM Sans,sans-serif' }}>
              <span style={{ fontSize:15, fontWeight:600, color:'#f0ede8' }}>{faq.q}</span>
              <span style={{ color:'rgba(255,255,255,0.35)', fontSize:22, flexShrink:0, transition:'transform 0.2s', transform:open===i?'rotate(45deg)':'none' }}>+</span>
            </button>
            {open === i && <div style={{ fontSize:14, color:'rgba(255,255,255,0.55)', lineHeight:1.7, paddingBottom:20 }}>{faq.a}</div>}
          </div>
        ))}
      </div>
    </section>
  )
}

function BuyModal({ product, onClose, onSuccess }) {
  const [step, setStep] = useState('form') // form | success
  const [form, setForm] = useState({ name:'', email:'', business:'', subdomain:'', notes:'' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const slugify = s => s.toLowerCase().replace(/[äöü]/g, c => ({ä:'ae',ö:'oe',ü:'ue'}[c])).replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')

  useEffect(() => {
    if (form.business) setForm(p => ({ ...p, subdomain: slugify(form.business) }))
  }, [form.business])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Name erforderlich'); return }
    if (!form.email.includes('@')) { setError('Gültige E-Mail erforderlich'); return }
    if (!form.business.trim()) { setError('Firmen-/Restaurant-Name erforderlich'); return }
    setError(''); setLoading(true)
    try {
      // Echter Stripe Checkout über Supabase Edge Function
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
      
      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
        body: JSON.stringify({
          product_type: product.id,
          business_name: form.business.trim(),
          email: form.email.trim().toLowerCase(),
          slug: form.subdomain.trim(),
          primary_color: '#e8420a',
        })
      })
      
      const data = await res.json()
      
      if (data.error) {
        setError(data.error)
        setLoading(false)
        return
      }
      
      // Weiterleitung zu Stripe Checkout
      if (data.url) {
        window.location.href = data.url
      }
    } catch(err) {
      setError('Verbindungsfehler. Bitte versuche es erneut.')
      setLoading(false)
    }
  }

  const inp = { width:'100%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:12, padding:'12px 14px', fontSize:14, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }

  return (
    <div onClick={e => e.target===e.currentTarget&&onClose()} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
      <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.12)', borderRadius:24, width:520, maxWidth:'100%', maxHeight:'92vh', overflowY:'auto' }}>
        <div style={{ padding:32 }}>
          {step === 'success' ? (
            <div style={{ textAlign:'center', padding:'20px 0' }}>
              <div style={{ fontSize:72, marginBottom:20 }}>🎉</div>
              <h2 style={{ fontSize:26, fontWeight:900, marginBottom:12, letterSpacing:'-0.03em' }}>Gleich ist deine App live!</h2>
              <p style={{ fontSize:15, color:'rgba(255,255,255,0.55)', lineHeight:1.7, marginBottom:28 }}>
                Wir richten deine App innerhalb von <strong style={{color:'#f0ede8'}}>24 Stunden</strong> ein und senden dir alle Details an <strong style={{color:'#f0ede8'}}>{form.email}</strong>.<br/><br/>
                Deine App wird erreichbar sein unter:<br/>
                <strong style={{color:'#7c3aed',fontSize:17}}>{form.subdomain}.appforge.de</strong>
              </p>
              <button onClick={onClose} style={{ background:'#7c3aed', color:'#fff', border:'none', borderRadius:13, padding:'14px 36px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Super, danke!</button>
            </div>
          ) : (
            <>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                    <span style={{ fontSize:28 }}>{product.emoji}</span>
                    <h2 style={{ fontSize:20, fontWeight:800, margin:0 }}>{product.name}</h2>
                  </div>
                  <p style={{ fontSize:13, color:'rgba(255,255,255,0.45)' }}>Einrichtung + 1. Monat kostenlos testen</p>
                </div>
                <button onClick={onClose} style={{ background:'none', border:'none', color:'rgba(255,255,255,0.4)', fontSize:26, cursor:'pointer', lineHeight:1 }}>×</button>
              </div>

              {/* Preis-Box */}
              <div style={{ background:`${product.color}12`, border:`1px solid ${product.color}33`, borderRadius:14, padding:'14px 18px', marginBottom:24, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <div>
                  <div style={{ fontSize:22, fontWeight:900 }}>{fmt(product.setupPrice)}</div>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginTop:2 }}>einmalig · danach {fmt(product.monthlyPrice)}/Monat</div>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:2 }}>⚡ App live in</div>
                  <div style={{ fontSize:13, fontWeight:700, color:product.color }}>24 Stunden</div>
                </div>
              </div>

              <div>
                {[
                  { k:'name', l:'Dein Name *', p:'Max Mustermann', t:'text' },
                  { k:'email', l:'E-Mail *', p:'max@deinrestaurant.de', t:'email' },
                  { k:'business', l:'Restaurant / Firmenname *', p:'Bella Italia', t:'text' },
                ].map(f => (
                  <div key={f.k} style={{ marginBottom:14 }}>
                    <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:6 }}>{f.l}</div>
                    <input type={f.t} value={form[f.k]} onChange={e => setForm(p=>({...p,[f.k]:e.target.value}))} placeholder={f.p} style={inp} />
                  </div>
                ))}

                {/* Subdomain Preview */}
                {form.subdomain && (
                  <div style={{ background:'rgba(124,58,237,0.1)', border:'1px solid rgba(124,58,237,0.25)', borderRadius:12, padding:'12px 14px', marginBottom:14 }}>
                    <div style={{ fontSize:11, color:'rgba(255,255,255,0.4)', marginBottom:4 }}>Deine App-Adresse</div>
                    <div style={{ fontSize:15, fontWeight:700, color:'#a78bfa' }}>{form.subdomain}.appforge.de</div>
                    <div style={{ fontSize:11, color:'rgba(255,255,255,0.3)', marginTop:3 }}>Eigene Domain möglich (einmalig +49€)</div>
                  </div>
                )}

                <div style={{ marginBottom:20 }}>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:6 }}>Anmerkungen (optional)</div>
                  <textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} placeholder="Besondere Wünsche, Farbe, etc." style={{ ...inp, minHeight:70, resize:'none' }} />
                </div>

                {error && <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#f87171', marginBottom:14 }}>{error}</div>}

                <button onClick={handleSubmit} type="button" disabled={loading} style={{ width:'100%', background:loading?'rgba(124,58,237,0.4)':product.color, border:'none', borderRadius:14, padding:'16px', fontSize:16, fontWeight:800, color:'#fff', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                  {loading ? '⏳ Wird verarbeitet…' : `💳 Jetzt kaufen — ${fmt(product.setupPrice)}`}
                </button>
                <p style={{ fontSize:11, color:'rgba(255,255,255,0.3)', textAlign:'center', marginTop:12 }}>
                  🔒 Sichere Zahlung · Kein Risiko · Jederzeit kündbar
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function ContactModal({ onClose }) {
  const [form, setForm] = useState({ name:'', email:'', message:'' })
  const [sent, setSent] = useState(false)
  const inp = { width:'100%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:12, padding:'12px 14px', fontSize:14, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }
  const send = () => { if(form.name&&form.email&&form.message) setSent(true) }
  return (
    <div onClick={e=>e.target===e.currentTarget&&onClose()} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:300, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
      <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.12)', borderRadius:24, width:480, maxWidth:'100%', padding:32 }}>
        {sent ? (
          <div style={{ textAlign:'center', padding:'16px 0' }}>
            <div style={{ fontSize:56, marginBottom:16 }}>✅</div>
            <h2 style={{ fontSize:22, fontWeight:800, marginBottom:8 }}>Nachricht gesendet!</h2>
            <p style={{ fontSize:14, color:'rgba(255,255,255,0.5)', marginBottom:24 }}>Ich melde mich innerhalb von 24 Stunden bei dir.</p>
            <button onClick={onClose} style={{ background:'#7c3aed', color:'#fff', border:'none', borderRadius:12, padding:'12px 28px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Schließen</button>
          </div>
        ) : (
          <>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
              <h2 style={{ fontSize:20, fontWeight:800 }}>Kontakt</h2>
              <button onClick={onClose} style={{ background:'none', border:'none', color:'rgba(255,255,255,0.4)', fontSize:26, cursor:'pointer' }}>×</button>
            </div>
            <div>
              {[['name','Name','Max Mustermann','text'],['email','E-Mail','max@gmail.com','email']].map(([k,l,p,t]) => (
                <div key={k} style={{ marginBottom:14 }}>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:6 }}>{l}</div>
                  <input type={t} value={form[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p} style={inp} />
                </div>
              ))}
              <div style={{ marginBottom:20 }}>
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.5)', marginBottom:6 }}>Nachricht</div>
                <textarea value={form.message} onChange={e=>setForm(p=>({...p,message:e.target.value}))} placeholder="Welche App interessiert dich? Hast du Fragen?" style={{ ...inp, minHeight:100, resize:'none' }} />
              </div>
              <button onClick={handleSubmit} type="button" style={{ width:'100%', background:'#7c3aed', border:'none', borderRadius:14, padding:'15px', fontSize:15, fontWeight:700, color:'#fff', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Nachricht senden →</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ── MAIN APP ──────────────────────────────────────────────
export default function App() {
  const [buyModal, setBuyModal] = useState(null)
  const [contactModal, setContactModal] = useState(false)

  useEffect(() => {
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault()
        document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' })
      })
    })
  }, [])

  return (
    <div style={{ background:'#06060a', minHeight:'100vh' }}>
      <Nav onContact={() => setContactModal(true)} />
      <Hero onStart={() => document.getElementById('produkte')?.scrollIntoView({ behavior:'smooth' })} />
      <HowItWorks />
      <Testimonials />

      {/* PRODUKTE */}
      <section id="produkte" style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ maxWidth:1200, margin:'0 auto' }}>
          <h2 style={{ fontSize:'clamp(26px,4vw,44px)', fontWeight:900, textAlign:'center', marginBottom:8, letterSpacing:'-0.03em' }}>9 Apps. Eine Plattform.</h2>
          <p style={{ fontSize:16, color:'rgba(255,255,255,0.45)', textAlign:'center', marginBottom:56 }}>Alle sofort live — ohne Technik, ohne Wartezeit</p>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(340px, 1fr))', gap:22 }}>
            {PRODUCTS.map(p => <ProductCard key={p.id} product={p} onBuy={setBuyModal} />)}
          </div>
        </div>
      </section>

      {/* PREISE */}
      <section id="preise" style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ maxWidth:900, margin:'0 auto' }}>
          <h2 style={{ fontSize:'clamp(26px,4vw,44px)', fontWeight:900, textAlign:'center', marginBottom:8, letterSpacing:'-0.03em' }}>Klare Preise</h2>
          <p style={{ fontSize:16, color:'rgba(255,255,255,0.45)', textAlign:'center', marginBottom:52 }}>Einmalig einrichten + günstiges Monats-Hosting</p>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:14 }}>
              <thead>
                <tr style={{ background:'rgba(255,255,255,0.04)' }}>
                  {['App','Einmalig','Monatlich','Beinhaltet'].map(h => <th key={h} style={{ padding:'14px 18px', textAlign:'left', color:'rgba(255,255,255,0.5)', fontWeight:600, fontSize:12, textTransform:'uppercase', letterSpacing:'0.06em', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {PRODUCTS.map((p, i) => (
                  <tr key={p.id} style={{ background:i%2?'rgba(255,255,255,0.015)':'transparent' }}>
                    <td style={{ padding:'14px 18px', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                        <span style={{ fontSize:20 }}>{p.emoji}</span>
                        <span style={{ fontWeight:600 }}>{p.name}</span>
                      </div>
                    </td>
                    <td style={{ padding:'14px 18px', fontWeight:700, color:'#f0ede8', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>{fmt(p.setupPrice)}</td>
                    <td style={{ padding:'14px 18px', color:'rgba(255,255,255,0.6)', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>{fmt(p.monthlyPrice)}/Mo</td>
                    <td style={{ padding:'14px 18px', fontSize:12, color:'rgba(255,255,255,0.4)', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>Hosting, DB, Updates, Support</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ background:'rgba(124,58,237,0.1)', border:'1px solid rgba(124,58,237,0.25)', borderRadius:16, padding:'18px 22px', marginTop:20, fontSize:14, color:'rgba(255,255,255,0.6)', lineHeight:1.7 }}>
            <strong style={{color:'#f0ede8'}}>Keine versteckten Kosten.</strong> Die einmalige Gebühr deckt Einrichtung und deinen persönlichen App-Bereich. Die monatliche Hosting-Gebühr umfasst Server, Datenbank, SSL-Zertifikat, Updates und E-Mail-Support. Kündigung jederzeit möglich.
          </div>
        </div>
      </section>

      <FAQ />

      {/* CTA Banner */}
      <section style={{ padding:'80px 5vw', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ maxWidth:660, margin:'0 auto', textAlign:'center', background:'linear-gradient(135deg, rgba(124,58,237,0.15), rgba(255,255,255,0.03))', border:'1px solid rgba(124,58,237,0.3)', borderRadius:28, padding:'56px 40px' }}>
          <h2 style={{ fontSize:'clamp(24px,4vw,42px)', fontWeight:900, marginBottom:14, letterSpacing:'-0.03em' }}>Bereit?</h2>
          <p style={{ fontSize:16, color:'rgba(255,255,255,0.5)', marginBottom:32, lineHeight:1.7 }}>Deine App ist in 3 Minuten live. Kein Risiko, jederzeit kündbar.</p>
          <button onClick={() => document.getElementById('produkte')?.scrollIntoView({ behavior:'smooth' })}
            style={{ background:'linear-gradient(135deg, #7c3aed, #9333ea)', color:'#fff', border:'none', borderRadius:14, padding:'17px 44px', fontSize:17, fontWeight:800, cursor:'pointer', boxShadow:'0 8px 32px rgba(124,58,237,0.4)', fontFamily:'DM Sans,sans-serif' }}>
            App auswählen →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop:'1px solid rgba(255,255,255,0.07)', padding:'40px 5vw' }}>
        <div style={{ maxWidth:1100, margin:'0 auto' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:16, marginBottom:24 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:28, height:28, borderRadius:7, background:'linear-gradient(135deg, #7c3aed, #a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14 }}>⚡</div>
              <span style={{ fontSize:16, fontWeight:800 }}>AppForge</span>
            </div>
            <div style={{ display:'flex', gap:24, flexWrap:'wrap' }}>
              {[['Impressum','impressum'],['Datenschutz','datenschutz'],['AGB','agb'],['Widerruf','widerruf']].map(l => (
                <a key={l} href="#" onClick={e=>{e.preventDefault();setLegalModal(l.toLowerCase())}} style={{ fontSize:13, color:'rgba(255,255,255,0.35)', textDecoration:'none' }}>{l}</a>
              ))}
              <a href="mailto:info@appforge.de" style={{ fontSize:13, color:'rgba(255,255,255,0.35)', textDecoration:'none' }}>Kontakt</a>
            </div>
            <div style={{ fontSize:13, color:'rgba(255,255,255,0.25)' }}>© {new Date().getFullYear()} AppForge</div>
          </div>
          <div style={{ borderTop:'1px solid rgba(255,255,255,0.05)', paddingTop:20, fontSize:12, color:'rgba(255,255,255,0.2)', lineHeight:1.6 }}>
            AppForge ist ein SaaS-Anbieter für White-Label Business-Apps. Alle Apps werden als Software-Dienstleistung bereitgestellt. 
            Preise inkl. MwSt. Monatliche Abonnements. Kündigung jederzeit möglich. 
            Zahlungsabwicklung über Stripe, Inc. Die Nutzung setzt die Akzeptanz unserer AGB voraus.
          </div>
        </div>
      </footer>

      {/* Rechtliche Modals */}
      {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}

      {/* Modals */}
      {buyModal && <BuyModal product={buyModal} onClose={() => setBuyModal(null)} />}
      {contactModal && <ContactModal onClose={() => setContactModal(false)} />}
    </div>
  )
}


function LegalModal({ type, onClose }) {
  const content = {
    impressum: {
      title: 'Impressum',
      body: `Angaben gemäß § 5 TMG

AppForge / [Dein Name]
[STRASSE UND HAUSNUMMER]
[PLZ ORT]

Vertreten durch: [Dein vollständiger Name]
Kontakt: info@appforge.de

Umsatzsteuer-ID: [DEINE UST-ID]
Handelsregister: [FALLS VORHANDEN]

Plattform der EU-Kommission zur Online-Streitbeilegung: https://ec.europa.eu/consumers/odr`
    },
    datenschutz: {
      title: 'Datenschutzerklärung',
      body: `1. Verantwortlicher
AppForge, [ADRESSE], info@appforge.de

2. Datenerhebung
Wir erheben Daten die du uns bei der Registrierung und Nutzung mitteilst (Name, E-Mail, Zahlungsdaten). Zahlungsdaten werden ausschließlich über Stripe verarbeitet.

3. Zweck
Bereitstellung des AppForge-Dienstes, Abrechnung, Kommunikation.

4. Speicherung
Daten werden auf Servern von Supabase (Frankfurt) gespeichert.

5. Deine Rechte
Auskunft, Berichtigung, Löschung, Widerspruch: info@appforge.de

6. Cookies
Wir setzen technisch notwendige Cookies ein. Keine Werbe-Cookies.

7. Stripe
Zahlungsabwicklung durch Stripe, Inc. Datenschutzerklärung: stripe.com/privacy`
    },
    agb: {
      title: 'Allgemeine Geschäftsbedingungen',
      body: `1. Geltungsbereich
Diese AGB gelten für alle Leistungen von AppForge.

2. Leistungsgegenstand  
AppForge stellt SaaS-Business-Apps als monatlich abonnierbaren Dienst zur Verfügung.

3. Vertragsschluss
Der Vertrag kommt mit Abschluss der Bestellung zustande.

4. Preise
Alle Preise inkl. MwSt. Einmalzahlung für Setup + monatliches Hosting-Abo.

5. Kündigung
Monatliches Abo. Kündigung jederzeit zum Monatsende möglich.

6. Datensicherheit
Kundendaten werden sicher auf EU-Servern gespeichert.

7. Haftung
AppForge haftet nicht für Umsatzverluste die durch Ausfälle entstehen.

8. Anwendbares Recht
Es gilt deutsches Recht.`
    },
    widerruf: {
      title: 'Widerrufsbelehrung',
      body: `Widerrufsrecht

Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen.

Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.

Um Ihr Widerrufsrecht auszuüben, müssen Sie uns ([NAME], info@appforge.de) mittels einer eindeutigen Erklärung über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren.

Hinweis: Bei digitalen Inhalten/SaaS erlischt das Widerrufsrecht sobald die Ausführung begonnen hat, wenn Sie ausdrücklich zugestimmt haben.`
    }
  }

  const c = content[type]
  if (!c) return null

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:400, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
      <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.12)', borderRadius:20, width:600, maxWidth:'95vw', maxHeight:'80vh', overflowY:'auto' }}>
        <div style={{ padding:'20px 24px', borderBottom:'1px solid rgba(255,255,255,0.07)', display:'flex', justifyContent:'space-between', alignItems:'center', position:'sticky', top:0, background:'#0e0e16' }}>
          <h2 style={{ fontSize:18, fontWeight:800, color:'#f0ede8', margin:0 }}>{c.title}</h2>
          <button onClick={onClose} style={{ background:'none', border:'none', color:'rgba(255,255,255,0.4)', fontSize:26, cursor:'pointer', lineHeight:1 }}>×</button>
        </div>
        <div style={{ padding:24 }}>
          <pre style={{ fontSize:13, color:'rgba(255,255,255,0.65)', lineHeight:1.8, whiteSpace:'pre-wrap', fontFamily:'DM Sans,sans-serif', margin:0 }}>{c.body}</pre>
          <p style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:24, fontStyle:'italic' }}>
            Hinweis: Diese Texte müssen vor dem echten Launch von einem Anwalt geprüft und auf deine spezifische Situation angepasst werden.
          </p>
        </div>
      </div>
    </div>
  )
}
