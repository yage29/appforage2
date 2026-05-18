import { useState, useEffect } from 'react'
import { getRestaurant, updateRestaurant, getOpeningHours, upsertOpeningHours, updateTenant, uploadAsset } from '../../lib/supabase'
import { Card, Btn, Inp, AC } from './_ui'
import toast from 'react-hot-toast'

const DAYS = ['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag']

export default function Settings({ tenant, tenantId }) {
  const [profile, setProfile] = useState({ name:tenant?.name||'', city:tenant?.city||'', zip:tenant?.zip||'', address:tenant?.address||'', phone:tenant?.phone||'', email:tenant?.email||'', primary_color:tenant?.primary_color||'#e8420a' })
  const [rest, setRest] = useState({ delivery_fee:'', min_order:'', free_delivery_from:'', delivery_radius_km:'', avg_delivery_minutes:'', cuisine:'', description:'', stripe_secret_key:'' })
  const [hours, setHours] = useState([])
  const [logoFile, setLogoFile] = useState(null)
  const [saving, setSaving] = useState(null)

  useEffect(() => {
    if (!tenantId) return
    getRestaurant(tenantId).then(r => { if(r) setRest({ delivery_fee:String(r.delivery_fee||''), min_order:String(r.min_order||''), free_delivery_from:String(r.free_delivery_from||''), delivery_radius_km:String(r.delivery_radius_km||''), avg_delivery_minutes:String(r.avg_delivery_minutes||''), cuisine:r.cuisine||'', description:r.description||'', stripe_secret_key:r.stripe_secret_key||'' }) })
    getOpeningHours(tenantId).then(h => {
      if(h.length>0) setHours(h)
      else setHours(Array.from({length:7},(_,i)=>({day_of_week:i,is_open:i>0,open_time:'11:00',close_time:'22:00'})))
    })
  }, [tenantId])

  const saveProfile = async () => {
    setSaving('profile')
    try {
      let logo_url = tenant?.logo_url
      if (logoFile) logo_url = await uploadAsset(tenantId, logoFile)
      await updateTenant(tenantId, { ...profile, logo_url })
      toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(null)
  }

  const saveDelivery = async () => {
    setSaving('delivery')
    try {
      await updateRestaurant(tenantId, { delivery_fee:parseFloat(rest.delivery_fee)||2.50, min_order:parseFloat(rest.min_order)||12, free_delivery_from:parseFloat(rest.free_delivery_from)||25, delivery_radius_km:parseInt(rest.delivery_radius_km)||5, avg_delivery_minutes:parseInt(rest.avg_delivery_minutes)||30, cuisine:rest.cuisine, description:rest.description })
      toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(null)
  }

  const saveHours = async () => {
    setSaving('hours')
    try { await upsertOpeningHours(tenantId, hours); toast.success('Gespeichert') }
    catch(e) { toast.error(e.message) }
    setSaving(null)
  }

  const saveStripe = async () => {
    setSaving('stripe')
    try { await updateRestaurant(tenantId, { stripe_secret_key:rest.stripe_secret_key.trim()||null }); toast.success('Stripe gespeichert') }
    catch(e) { toast.error(e.message) }
    setSaving(null)
  }

  const setH = (i, key, val) => setHours(p => p.map((h,j) => j===i ? {...h,[key]:val} : h))

  return (
    <div>
      <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20,letterSpacing:'-0.02em' }}>Einstellungen</h1>

      <Card title="🏪 Restaurant-Profil" action={<Btn onClick={saveProfile} loading={saving==='profile'} small>Speichern</Btn>}>
        <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12 }}>
          {[['name','Restaurant-Name'],['city','Stadt'],['zip','PLZ'],['address','Adresse'],['phone','Telefon'],['email','E-Mail']].map(([k,l])=>(
            <div key={k}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><Inp value={profile[k]} onChange={v=>setProfile(p=>({...p,[k]:v}))} placeholder={l} /></div>
          ))}
        </div>
        <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Hauptfarbe</div>
          <div style={{ display:'flex',alignItems:'center',gap:10 }}>
            <input type="color" value={profile.primary_color} onChange={e=>setProfile(p=>({...p,primary_color:e.target.value}))} style={{ width:44,height:36,borderRadius:8,border:'none',cursor:'pointer',padding:2 }} />
            <Inp value={profile.primary_color} onChange={v=>setProfile(p=>({...p,primary_color:v}))} placeholder="#e8420a" style={{ width:130 }} />
          </div>
        </div>
        <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Logo</div>
          <input type="file" accept="image/*" onChange={e=>setLogoFile(e.target.files[0])} style={{ fontSize:12,color:'#9b9690' }} />
          {(logoFile||tenant?.logo_url)&&<div style={{ marginTop:8,width:60,height:60,borderRadius:12,overflow:'hidden' }}><img src={logoFile?URL.createObjectURL(logoFile):tenant?.logo_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} /></div>}
        </div>
      </Card>

      <Card title="🛵 Liefereinstellungen" action={<Btn onClick={saveDelivery} loading={saving==='delivery'} small>Speichern</Btn>}>
        <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
          {[['delivery_fee','Liefergebühr €'],['min_order','Mindestbestellwert €'],['free_delivery_from','Gratis-Lieferung ab €'],['delivery_radius_km','Lieferradius km'],['avg_delivery_minutes','Ø Lieferzeit Min'],['cuisine','Küche/Kategorie']].map(([k,l])=>(
            <div key={k}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><Inp value={rest[k]} onChange={v=>setRest(p=>({...p,[k]:v}))} placeholder={l} type={k==='cuisine'?'text':'number'} /></div>
          ))}
        </div>
        <div style={{ marginTop:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Beschreibung</div><textarea value={rest.description} onChange={e=>setRest(p=>({...p,description:e.target.value}))} placeholder="Kurze Beschreibung deines Restaurants" style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',resize:'none',minHeight:60 }} /></div>
      </Card>

      <Card title="🕐 Öffnungszeiten" action={<Btn onClick={saveHours} loading={saving==='hours'} small>Speichern</Btn>}>
        {hours.map((h,i) => (
          <div key={i} style={{ display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
            <div style={{ width:90,fontSize:13,color:'#9b9690' }}>{DAYS[h.day_of_week]}</div>
            <label style={{ display:'flex',alignItems:'center',gap:6,cursor:'pointer' }}>
              <input type="checkbox" checked={h.is_open} onChange={e=>setH(i,'is_open',e.target.checked)} />
              <span style={{ fontSize:12,color:h.is_open?'#3ecf8e':'#5c5955',fontWeight:600 }}>{h.is_open?'Offen':'Zu'}</span>
            </label>
            {h.is_open && <>
              <input type="time" value={h.open_time||'11:00'} onChange={e=>setH(i,'open_time',e.target.value)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'5px 8px',fontSize:12,color:'#f0ede8',outline:'none' }} />
              <span style={{ color:'#5c5955',fontSize:12 }}>–</span>
              <input type="time" value={h.close_time||'22:00'} onChange={e=>setH(i,'close_time',e.target.value)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'5px 8px',fontSize:12,color:'#f0ede8',outline:'none' }} />
            </>}
          </div>
        ))}
      </Card>

      <Card title="💳 Stripe (Kartenzahlung)" action={<Btn onClick={saveStripe} loading={saving==='stripe'} small>Speichern</Btn>}>
        <div style={{ background:'rgba(240,165,0,0.07)',border:'1px solid rgba(240,165,0,0.15)',borderRadius:10,padding:'11px 14px',fontSize:12,color:'#9b9690',marginBottom:14,lineHeight:1.6 }}>
          Stripe Secret Key von <strong style={{color:AC}}>dashboard.stripe.com → Developers → API Keys</strong><br/>
          Trage hier <strong>sk_live_…</strong> (oder sk_test_… zum Testen) ein.
        </div>
        <Inp value={rest.stripe_secret_key} onChange={v=>setRest(p=>({...p,stripe_secret_key:v}))} placeholder="sk_live_…" type="password" />
      </Card>
    </div>
  )
}

function QRCodeSection({ tenant }) {
  const ac = tenant?.primary_color || '#e8420a'
  const url = typeof window !== 'undefined'
    ? window.location.origin + (new URLSearchParams(window.location.search).get('slug') ? '?slug=' + new URLSearchParams(window.location.search).get('slug') : '')
    : ''
  const qrColor = ac.replace('#', '')
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}&color=${qrColor}&bgcolor=ffffff&margin=10`

  const downloadQR = async () => {
    try {
      const res = await fetch(qrSrc)
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${tenant?.slug || 'app'}-qr-code.png`
      a.click()
    } catch { alert('Download fehlgeschlagen — Screenshot verwenden') }
  }

  const copyLink = () => {
    navigator.clipboard?.writeText(url).then(() => toast.success('Link kopiert!'))
  }

  return (
    <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:20, marginTop:20 }}>
      <div style={{ fontSize:14, fontWeight:700, color:'#f0ede8', marginBottom:4 }}>📱 App-QR-Code</div>
      <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:16, lineHeight:1.6 }}>
        Kunden scannen diesen Code und haben die App sofort auf dem Handy.<br/>
        Perfekt für Instagram, Flyer, Tischaufsteller oder dein Schaufenster.
      </div>
      <div style={{ display:'flex', gap:16, alignItems:'flex-start', flexWrap:'wrap' }}>
        <div style={{ background:'#fff', borderRadius:12, padding:10, flexShrink:0 }}>
          <img src={qrSrc} alt="QR Code" style={{ width:140, height:140, display:'block' }} />
        </div>
        <div style={{ flex:1, minWidth:180 }}>
          <div style={{ fontSize:11, color:'rgba(255,255,255,0.4)', marginBottom:6 }}>DEIN APP-LINK</div>
          <div style={{ background:'rgba(255,255,255,0.06)', borderRadius:8, padding:'8px 12px', fontSize:11, color:ac, wordBreak:'break-all', marginBottom:12 }}>{url}</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button onClick={downloadQR}
              style={{ background:ac, color:'#fff', border:'none', borderRadius:9, padding:'9px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              ⬇ QR-Code laden
            </button>
            <button onClick={copyLink}
              style={{ background:'rgba(255,255,255,0.08)', color:'#f0ede8', border:'1px solid rgba(255,255,255,0.12)', borderRadius:9, padding:'9px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              🔗 Link kopieren
            </button>
          </div>
          <div style={{ marginTop:10, fontSize:11, color:'rgba(255,255,255,0.3)', lineHeight:1.7 }}>
            iPhone: Teilen ↑ → Zum Home-Bildschirm<br/>
            Android: Menü ⋮ → App installieren
          </div>
        </div>
      </div>
      <QRCodeSection tenant={tenant} />
    </div>
  )
}
