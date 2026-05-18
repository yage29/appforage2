import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

const PRODUCTS = [
  { id:'delivery', name:'Liefer-App',          emoji:'🛵', color:'#e8420a', desc:'Bestellungen, Fahrer, Küche — für Restaurants & Lieferdienste' },
  { id:'events',   name:'Event-App',            emoji:'🎭', color:'#7c3aed', desc:'Tickets, QR-Scanner, Einlass — für Clubs & Veranstalter' },
  { id:'booking',  name:'Buchungs-App',         emoji:'📅', color:'#0891b2', desc:'Termine, Mitarbeiter, Kalender — für Salons & Coaches' },
  { id:'table',    name:'Tischreservierung',    emoji:'🍽️', color:'#059669', desc:'Reservierungen, Kapazität — für Restaurants' },
  { id:'menu',     name:'Digitale Speisekarte', emoji:'📱', color:'#d97706', desc:'QR-Code Speisekarte mit Allergenen & Suche' },
  { id:'loyalty',  name:'Treue-App',            emoji:'⭐', color:'#f59e0b', desc:'Stempelkarten & Kundenbindung — für lokale Betriebe' },
  { id:'shop',     name:'Online-Shop',          emoji:'🛒', color:'#db2777', desc:'Produkte, Warenkorb, Bestellungen — für lokalen Handel' },
  { id:'fitness',  name:'Fitness-App',          emoji:'💪', color:'#6d28d9', desc:'Kurse, Warteliste, Mitglieder — für Studios & Trainer' },
  { id:'crm',      name:'CRM & Kunden',         emoji:'🧠', color:'#7c3aed', desc:'Kundenverwaltung & Kampagnen — für alle Betriebe' },
]

function Loader({ color = '#7c3aed' }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:40 }}>
      <div style={{ width:28, height:28, border:`3px solid ${color}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
    </div>
  )
}

export default function OnboardingApp() {
  const [step, setStep] = useState(1)
  const [product, setProduct] = useState(null)
  const [form, setForm] = useState({ name:'', email:'', slug:'', password:'', city:'' })
  const [logo, setLogo] = useState(null)
  const [color, setColor] = useState('#e8420a')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [checkingSlug, setCheckingSlug] = useState(false)
  const [slugAvailable, setSlugAvailable] = useState(null)

  const selProd = PRODUCTS.find(p => p.id === product)
  const ac = selProd?.color || '#7c3aed'

  const slugify = s => s.toLowerCase()
    .replace(/[äöüÄÖÜ]/g, c => ({ä:'ae',ö:'oe',ü:'ue',Ä:'ae',Ö:'oe',Ü:'ue'})[c] || c)
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  const upd = (k, v) => {
    setForm(p => {
      const n = { ...p, [k]: v }
      if (k === 'name') { n.slug = slugify(v); setSlugAvailable(null) }
      return n
    })
  }

  const checkSlug = async () => {
    if (!form.slug || form.slug.length < 3) return
    setCheckingSlug(true)
    const { data } = await supabase.from('tenants').select('id').eq('slug', form.slug).maybeSingle()
    setSlugAvailable(!data)
    setCheckingSlug(false)
  }

  const submit = async () => {
    if (!form.name || !form.email || !form.slug || !form.password) {
      setError('Bitte alle Pflichtfelder ausfüllen'); return
    }
    if (!form.email.includes('@')) { setError('Ungültige E-Mail'); return }
    if (form.password.length < 8) { setError('Passwort muss mindestens 8 Zeichen haben'); return }
    if (slugAvailable === false) { setError('Diese Subdomain ist bereits vergeben'); return }

    setLoading(true)
    setError('')

    try {
      // Logo hochladen (falls vorhanden)
      let logoUrl = null
      if (logo) {
        const ext = logo.name.split('.').pop()
        const path = `logos/${form.slug}-${Date.now()}.${ext}`
        const { error: upErr } = await supabase.storage.from('appforge').upload(path, logo, { upsert: true, contentType: logo.type })
        if (!upErr) logoUrl = supabase.storage.from('appforge').getPublicUrl(path).data.publicUrl
      }

      // Tenant über Edge Function erstellen (NICHT direkt in DB!)
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      const res = await fetch(`${supabaseUrl}/functions/v1/create-tenant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          product_type: product,
          name: form.name.trim(),
          slug: form.slug.trim(),
          email: form.email.trim().toLowerCase(),
          primary_color: color,
          logo_url: logoUrl,
          admin_password: form.password, // Das vom Nutzer eingegebene Passwort
        })
      })

      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Tenant-Erstellung fehlgeschlagen')

      // Passwort wurde direkt in create-tenant gesetzt - kein Reset-Link nötig

      setResult({
        tenant: { slug: data.slug, id: data.tenant_id },
        adminEmail: form.email.trim().toLowerCase(),
        appUrl: data.app_url,
        adminUrl: data.admin_url,
      })
      setStep(4)

    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  const style = {
    wrap: { maxWidth:580, margin:'0 auto', minHeight:'100vh', background:'#06060a', color:'#f0ede8', fontFamily:'DM Sans,sans-serif', padding:'0 0 60px' },
    header: { padding:'24px 24px 20px', borderBottom:'1px solid rgba(255,255,255,0.07)' },
    body: { padding:'24px 24px' },
    inp: { width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:12, padding:'13px 15px', fontSize:14, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' },
    label: { fontSize:12, color:'rgba(255,255,255,0.45)', marginBottom:6, display:'block' },
    btn: (bg='#7c3aed', fg='#fff') => ({ width:'100%', background:bg, color:fg, border:'none', borderRadius:14, padding:'15px', fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif', marginTop:8 }),
  }

  return (
    <div style={style.wrap}>
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>

      {/* Header */}
      <div style={style.header}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
          <div style={{ width:28, height:28, borderRadius:7, background:'linear-gradient(135deg,#7c3aed,#a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14 }}>⚡</div>
          <span style={{ fontSize:16, fontWeight:800, letterSpacing:'-0.02em' }}>AppForge</span>
        </div>
        {/* Progress */}
        <div style={{ display:'flex', gap:6 }}>
          {[1,2,3].map(n => (
            <div key={n} style={{ flex:1, height:4, borderRadius:2, background:step>n?ac:step===n?ac:'rgba(255,255,255,0.1)', opacity:step>=n?1:0.4 }} />
          ))}
        </div>
        <div style={{ fontSize:12, color:'rgba(255,255,255,0.35)', marginTop:8 }}>Schritt {Math.min(step,3)} von 3</div>
      </div>

      <div style={style.body}>

        {/* STEP 1: Produkt wählen */}
        {step === 1 && (
          <div>
            <h1 style={{ fontSize:24, fontWeight:900, marginBottom:6, letterSpacing:'-0.03em' }}>Welche App brauchst du?</h1>
            <p style={{ fontSize:14, color:'rgba(255,255,255,0.45)', marginBottom:24, lineHeight:1.6 }}>Wähle die App die am besten zu deinem Business passt.</p>
            <div style={{ display:'grid', gap:10 }}>
              {PRODUCTS.map(p => (
                <div key={p.id} onClick={() => { setProduct(p.id); setColor(p.color) }}
                  style={{ background:product===p.id?`${p.color}15`:'rgba(255,255,255,0.04)', border:`1.5px solid ${product===p.id?p.color:'rgba(255,255,255,0.08)'}`, borderRadius:14, padding:'14px 16px', cursor:'pointer', display:'flex', alignItems:'center', gap:14, transition:'all 0.15s' }}>
                  <div style={{ width:44, height:44, borderRadius:12, background:`${p.color}22`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, flexShrink:0 }}>{p.emoji}</div>
                  <div>
                    <div style={{ fontSize:15, fontWeight:700, marginBottom:3, color: product===p.id ? p.color : '#f0ede8' }}>{p.name}</div>
                    <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', lineHeight:1.5 }}>{p.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => product && setStep(2)} disabled={!product}
              style={style.btn(product ? ac : 'rgba(255,255,255,0.08)', product ? '#fff' : 'rgba(255,255,255,0.3)')}>
              Weiter →
            </button>
          </div>
        )}

        {/* STEP 2: Business-Infos */}
        {step === 2 && (
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
              <div style={{ width:40, height:40, borderRadius:10, background:`${ac}22`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20 }}>{selProd?.emoji}</div>
              <div>
                <h1 style={{ fontSize:20, fontWeight:800, margin:0, letterSpacing:'-0.02em' }}>{selProd?.name}</h1>
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.35)', marginTop:2 }}>Deine App wird in Minuten fertig</div>
              </div>
            </div>

            {[
              ['name','Business-Name *','Bella Italia Lieferservice'],
              ['email','Deine E-Mail (für Admin-Login) *','info@bella-italia.de'],
              ['city','Stadt','Stuttgart'],
            ].map(([k,l,p]) => (
              <div key={k} style={{ marginBottom:14 }}>
                <label style={style.label}>{l}</label>
                <input value={form[k]} onChange={e=>upd(k,e.target.value)} placeholder={p} style={style.inp} />
              </div>
            ))}

            {/* Passwort */}
            <div style={{ marginBottom:14 }}>
              <label style={style.label}>Passwort für dein Admin-Dashboard *</label>
              <input type="password" value={form.password} onChange={e=>upd('password',e.target.value)} placeholder="Mindestens 8 Zeichen" style={style.inp} />
            </div>

            {/* Subdomain */}
            <div style={{ marginBottom:14 }}>
              <label style={style.label}>Deine App-URL (Subdomain) *</label>
              <div style={{ display:'flex', alignItems:'center' }}>
                <input value={form.slug} onChange={e=>{ setForm(p=>({...p,slug:slugify(e.target.value)})); setSlugAvailable(null) }}
                  onBlur={checkSlug} placeholder="bella-italia"
                  style={{ ...style.inp, borderRadius:'12px 0 0 12px', borderRight:'none' }} />
                <div style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderLeft:'none', borderRadius:'0 12px 12px 0', padding:'13px 14px', fontSize:13, color:'rgba(255,255,255,0.4)', whiteSpace:'nowrap' }}>.appforge.de</div>
              </div>
              {checkingSlug && <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:4 }}>Prüfe Verfügbarkeit…</div>}
              {slugAvailable === true && <div style={{ fontSize:12, color:'#3ecf8e', marginTop:4 }}>✅ Verfügbar!</div>}
              {slugAvailable === false && <div style={{ fontSize:12, color:'#f04040', marginTop:4 }}>❌ Bereits vergeben</div>}
            </div>

            {/* Hauptfarbe */}
            <div style={{ marginBottom:14 }}>
              <label style={style.label}>Hauptfarbe</label>
              <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                <input type="color" value={color} onChange={e=>setColor(e.target.value)} style={{ width:48, height:44, borderRadius:10, border:'none', cursor:'pointer', padding:4 }} />
                <div style={{ display:'flex', gap:6 }}>
                  {['#e8420a','#7c3aed','#0891b2','#059669','#d97706','#db2777'].map(c => (
                    <div key={c} onClick={()=>setColor(c)} style={{ width:28, height:28, borderRadius:'50%', background:c, cursor:'pointer', border:`2px solid ${color===c?'#fff':'transparent'}` }} />
                  ))}
                </div>
              </div>
            </div>

            {/* Logo */}
            <div style={{ marginBottom:20 }}>
              <label style={style.label}>Logo (optional)</label>
              {logo ? (
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <img src={URL.createObjectURL(logo)} style={{ width:48, height:48, borderRadius:10, objectFit:'cover' }} />
                  <div>
                    <div style={{ fontSize:13, color:'#f0ede8' }}>{logo.name}</div>
                    <button onClick={()=>setLogo(null)} style={{ background:'none', border:'none', color:'rgba(255,255,255,0.3)', fontSize:12, cursor:'pointer', padding:0, fontFamily:'DM Sans,sans-serif' }}>Entfernen</button>
                  </div>
                </div>
              ) : (
                <label style={{ display:'block', background:'rgba(255,255,255,0.04)', border:'1.5px dashed rgba(255,255,255,0.15)', borderRadius:12, padding:'16px', textAlign:'center', cursor:'pointer', fontSize:13, color:'rgba(255,255,255,0.4)' }}>
                  📷 Logo auswählen (JPG, PNG, max. 5 MB)
                  <input type="file" accept="image/*" onChange={e=>setLogo(e.target.files[0])} style={{ display:'none' }} />
                </label>
              )}
            </div>

            {error && <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#f04040', marginBottom:14 }}>{error}</div>}

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={()=>setStep(1)} style={{ flex:1, background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:14, padding:'15px', fontSize:15, fontWeight:600, cursor:'pointer', color:'rgba(255,255,255,0.6)', fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
              <button onClick={() => setStep(3)} disabled={!form.name||!form.email||!form.slug||!form.password}
                style={{ flex:2, background:form.name&&form.email&&form.slug&&form.password?ac:'rgba(255,255,255,0.08)', color:form.name&&form.email&&form.slug&&form.password?'#fff':'rgba(255,255,255,0.3)', border:'none', borderRadius:14, padding:'15px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                Weiter →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Bestätigung & Launch */}
        {step === 3 && (
          <div>
            <h1 style={{ fontSize:24, fontWeight:900, marginBottom:6, letterSpacing:'-0.03em' }}>Alles bereit!</h1>
            <p style={{ fontSize:14, color:'rgba(255,255,255,0.45)', marginBottom:24 }}>Überprüfe deine Angaben und starte dann deine App.</p>

            <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:16, padding:20, marginBottom:20 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
                <div style={{ width:52, height:52, borderRadius:14, background:`${ac}22`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:26, flexShrink:0 }}>{selProd?.emoji}</div>
                <div>
                  <div style={{ fontSize:18, fontWeight:700 }}>{form.name}</div>
                  <div style={{ fontSize:13, color:'rgba(255,255,255,0.4)' }}>{selProd?.name}</div>
                </div>
              </div>
              {[
                ['🌐','App-URL',`${form.slug}.appforge.de`],
                ['📧','Admin-Login',form.email],
                ['🏙️','Stadt',form.city||'–'],
              ].map(([icon,label,val]) => (
                <div key={label} style={{ display:'flex', gap:10, padding:'8px 0', borderTop:'1px solid rgba(255,255,255,0.06)' }}>
                  <span>{icon}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:11, color:'rgba(255,255,255,0.35)', marginBottom:1 }}>{label}</div>
                    <div style={{ fontSize:13, color:'#f0ede8' }}>{val}</div>
                  </div>
                </div>
              ))}
            </div>

            {error && <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#f04040', marginBottom:14 }}>{error}</div>}

            {loading ? (
              <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:14, padding:30, textAlign:'center' }}>
                <Loader color={ac} />
                <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', marginTop:12 }}>App wird erstellt…</div>
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:6 }}>Datenbank • Admin-Account • E-Mail</div>
              </div>
            ) : (
              <div style={{ display:'flex', gap:10 }}>
                <button onClick={()=>setStep(2)} style={{ flex:1, background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:14, padding:'15px', fontSize:15, fontWeight:600, cursor:'pointer', color:'rgba(255,255,255,0.6)', fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
                <button onClick={submit} style={{ flex:2, background:ac, color:'#fff', border:'none', borderRadius:14, padding:'15px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                  🚀 App jetzt erstellen
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Fertig */}
        {step === 4 && result && (
          <div style={{ textAlign:'center', paddingTop:20 }}>
            <div style={{ fontSize:80, marginBottom:20 }}>🎉</div>
            <h2 style={{ fontSize:28, fontWeight:900, marginBottom:12, letterSpacing:'-0.03em' }}>Deine App ist live!</h2>
            <p style={{ fontSize:16, color:'rgba(255,255,255,0.55)', marginBottom:32, lineHeight:1.7 }}>
              Du bekommst gleich eine E-Mail mit allen Zugangsdaten.
            </p>

            {[
              [`🌐 Kunden-App`, `${result.tenant.slug}.appforge.de`],
              [`⚙️ Admin-Dashboard`, `${result.tenant.slug}.appforge.de/admin`],
              product === 'delivery' ? [`🛵 Fahrer-App`, `${result.tenant.slug}.appforge.de/driver`] : null,
            ].filter(Boolean).map(([label, url]) => (
              <div key={label} style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:14, padding:16, marginBottom:10, textAlign:'left' }}>
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:4 }}>{label}</div>
                <a href={`https://${url}`} target="_blank" rel="noopener" style={{ fontSize:16, fontWeight:700, color:ac, textDecoration:'none' }}>
                  {url} →
                </a>
              </div>
            ))}

            <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:14, padding:16, marginTop:16, textAlign:'left' }}>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:6 }}>Admin-Login</div>
              <div style={{ fontSize:14, color:'#f0ede8' }}>{result.adminEmail}</div>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:4 }}>Login mit dem Passwort das du festgelegt hast.</div>
            </div>

            <div style={{ background:`${ac}12`, border:`1px solid ${ac}33`, borderRadius:14, padding:16, marginTop:16, fontSize:13, color:'rgba(255,255,255,0.6)', lineHeight:1.8, textAlign:'left' }}>
              <strong style={{ color:ac }}>Nächste Schritte:</strong><br/>
              1. E-Mail prüfen und Passwort setzen<br/>
              2. Im Admin-Dashboard anmelden<br/>
              3. Logo & Farben anpassen<br/>
              4. {product === 'delivery' ? 'Gerichte & Öffnungszeiten eintragen' : product === 'booking' ? 'Leistungen & Mitarbeiter anlegen' : product === 'events' ? 'Erstes Event erstellen' : 'Inhalte eintragen'}<br/>
              5. Kunden-URL teilen → sofort nutzbar!
            </div>

            <a href={`https://${result.tenant.slug}.appforge.de/admin`} target="_blank" rel="noopener"
              style={{ display:'block', marginTop:24, background:ac, color:'#fff', borderRadius:14, padding:'16px', fontSize:16, fontWeight:700, textDecoration:'none' }}>
              Zum Admin-Dashboard →
            </a>
          </div>
        )}

      </div>
    </div>
  )
}
