import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getBookings, getServices, getStaff, createBooking, updateBookingStatus, createService, createStaffMember } from '../../lib/supabase'
import toast from 'react-hot-toast'

const AC = '#0891b2'

export default function BookingAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('bookings')
  const [bookings, setBookings] = useState([])
  const [services, setServices] = useState([])
  const [staff, setStaff] = useState([])
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => { if(tenant?.id) load() }, [tenant?.id, date])

  const load = async () => {
    const [b, s, st] = await Promise.all([getBookings(tenant.id, date), getServices(tenant.id), getStaff(tenant.id)])
    setBookings(b); setServices(s); setStaff(st)
  }

  const saveService = async () => {
    if (!form.name) { toast.error('Name erforderlich'); return }
    setSaving(true)
    try {
      await createService({ tenant_id: tenant.id, name: form.name, description: form.description||'', duration_minutes: parseInt(form.duration_minutes)||60, price: parseFloat(form.price)||null })
      await load(); setModal(null); toast.success('Leistung gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const saveStaff = async () => {
    if (!form.name) { toast.error('Name erforderlich'); return }
    setSaving(true)
    try {
      await createStaffMember({ tenant_id: tenant.id, name: form.name, email: form.email||null, bio: form.bio||null })
      await load(); setModal(null); toast.success('Mitarbeiter gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  if (!tenant) return <div style={{ minHeight:'100vh', background:'#0a0a0f', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontFamily:'DM Sans,sans-serif' }}>Laden…</div>

  const inp = { width:'100%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:9, padding:'9px 12px', fontSize:13, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }
  const STATUS_COLOR = { confirmed:'#3ecf8e', cancelled:'#f04040', completed:'#9b9690', pending:'#f0a500', no_show:'#f04040' }

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#0a0a0f', fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200, background:'#111118', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0, zIndex:50 }}>
        <div style={{ padding:'18px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url && <img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Buchungs Admin</div>
        </div>
        <nav style={{ flex:1, padding:'10px 8px' }}>
          {[['bookings','📅','Buchungen'],['services','💼','Leistungen'],['staff','👤','Mitarbeiter']].map(([k,i,l])=>(
            <div key={k} onClick={()=>setTab(k)} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===k?`${AC}15`:'transparent',border:`1px solid ${tab===k?`${AC}33`:'transparent'}` }}>
              <span>{i}</span><span style={{ fontSize:13,fontWeight:tab===k?600:400,color:tab===k?AC:'#9b9690' }}>{l}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>

      <div style={{ flex:1, marginLeft:200, padding:'24px 28px' }}>
        {tab === 'bookings' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Buchungen</h1>
              <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{ background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'8px 12px',fontSize:13,color:'#f0ede8',outline:'none' }} />
            </div>
            {bookings.length === 0 ? (
              <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Keine Buchungen an diesem Tag</div>
            ) : bookings.map(b => (
              <div key={b.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18,marginBottom:12,display:'flex',gap:16,alignItems:'center' }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:15,fontWeight:600,color:'#f0ede8',marginBottom:2 }}>{b.customer_name}</div>
                  <div style={{ fontSize:13,color:'#5c5955' }}>{b.services?.name} · {new Date(b.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} – {new Date(b.ends_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr</div>
                  {b.staff_members?.name && <div style={{ fontSize:12,color:'#5c5955',marginTop:2 }}>👤 {b.staff_members.name}</div>}
                  {b.customer_phone && <div style={{ fontSize:12,color:'#5c5955' }}>📞 {b.customer_phone}</div>}
                  {b.notes && <div style={{ fontSize:12,color:'#9b9690',marginTop:4 }}>📝 {b.notes}</div>}
                </div>
                <div style={{ textAlign:'right' }}>
                  <span style={{ background:`${STATUS_COLOR[b.status]||'#9b9690'}18`,color:STATUS_COLOR[b.status]||'#9b9690',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{b.status}</span>
                  {b.price && <div style={{ fontSize:14,fontWeight:700,color:AC,marginTop:4 }}>€ {b.price}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'services' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Leistungen</h1>
              <button onClick={()=>{setForm({});setModal('service')}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Leistung</button>
            </div>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:14 }}>
              {services.map(s => (
                <div key={s.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18 }}>
                  <div style={{ fontSize:15,fontWeight:600,color:'#f0ede8',marginBottom:4 }}>{s.name}</div>
                  {s.description && <div style={{ fontSize:13,color:'#5c5955',marginBottom:8 }}>{s.description}</div>}
                  <div style={{ display:'flex',justifyContent:'space-between',fontSize:13 }}>
                    <span style={{ color:'#9b9690' }}>⏱ {s.duration_minutes} Min</span>
                    {s.price && <span style={{ color:AC,fontWeight:600 }}>€ {s.price}</span>}
                  </div>
                </div>
              ))}
              {services.length === 0 && <div style={{ gridColumn:'1/-1',textAlign:'center',padding:40,color:'#5c5955' }}>Keine Leistungen. Füge deine erste Leistung hinzu.</div>}
            </div>
          </div>
        )}

        {tab === 'staff' && (
          <div>
            
          <QRCodeSection tenant={tenant} />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Mitarbeiter</h1>
              <button onClick={()=>{setForm({});setModal('staff')}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Mitarbeiter</button>
            </div>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:14 }}>
              {staff.map(s => (
                <div key={s.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18,textAlign:'center' }}>
                  <div style={{ width:56,height:56,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,margin:'0 auto 12px' }}>👤</div>
                  <div style={{ fontSize:15,fontWeight:600,color:'#f0ede8',marginBottom:2 }}>{s.name}</div>
                  {s.email && <div style={{ fontSize:12,color:'#5c5955' }}>{s.email}</div>}
                  {s.bio && <div style={{ fontSize:12,color:'#9b9690',marginTop:6 }}>{s.bio}</div>}
                </div>
              ))}
              {staff.length === 0 && <div style={{ gridColumn:'1/-1',textAlign:'center',padding:40,color:'#5c5955' }}>Noch keine Mitarbeiter.</div>}
            </div>
          </div>
        )}
      </div>

      {modal === 'service' && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:420,maxWidth:'95vw',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:18 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>Leistung hinzufügen</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Haarschnitt'],['description','Beschreibung','Kurze Beschreibung'],['duration_minutes','Dauer (Minuten)','60'],['price','Preis €','50']].map(([k,l,p])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><input value={form[k]||''} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end',marginTop:16 }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveService} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
            </div>
          </div>
        </div>
      )}

      {modal === 'staff' && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:420,maxWidth:'95vw',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:18 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>Mitarbeiter hinzufügen</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Max Muster'],['email','E-Mail','max@salon.de'],['bio','Bio','Spezialisierung…']].map(([k,l,p])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><input value={form[k]||''} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end',marginTop:16 }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveStaff} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


function QRCodeSection({ tenant }) {
  const ac = tenant?.primary_color || '#7c3aed'
  const url = typeof window !== 'undefined'
    ? window.location.origin + (new URLSearchParams(window.location.search).get('slug') ? '?slug=' + new URLSearchParams(window.location.search).get('slug') : '')
    : ''
  const qrColor = ac.replace('#', '')
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}&color=${qrColor}&bgcolor=ffffff&margin=10`

  const downloadQR = async () => {
    try {
      const res = await fetch(qrSrc)
      const blob = await res.blob()
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = (tenant?.slug || 'app') + '-qr-code.png'; a.click()
    } catch { alert('Screenshot verwenden') }
  }

  return (
    <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:20, marginTop:20 }}>
      <div style={{ fontSize:14, fontWeight:700, color:'#f0ede8', marginBottom:4 }}>📱 App-QR-Code</div>
      <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:16, lineHeight:1.6 }}>
        Kunden scannen → App ist sofort auf dem Handy.<br/>Für Instagram, Flyer, Aufsteller.
      </div>
      <div style={{ display:'flex', gap:14, alignItems:'flex-start', flexWrap:'wrap' }}>
        <div style={{ background:'#fff', borderRadius:12, padding:10, flexShrink:0 }}>
          <img src={qrSrc} alt="QR Code" style={{ width:130, height:130, display:'block' }} />
        </div>
        <div style={{ flex:1, minWidth:160 }}>
          <div style={{ background:'rgba(255,255,255,0.06)', borderRadius:8, padding:'8px 12px', fontSize:11, color:ac, wordBreak:'break-all', marginBottom:10 }}>{url}</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button onClick={downloadQR} style={{ background:ac, color:'#fff', border:'none', borderRadius:8, padding:'8px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>⬇ QR laden</button>
            <button onClick={() => navigator.clipboard?.writeText(url).then(() => alert('Kopiert!'))} style={{ background:'rgba(255,255,255,0.08)', color:'#f0ede8', border:'1px solid rgba(255,255,255,0.12)', borderRadius:8, padding:'8px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>🔗 Link</button>
          </div>
          <div style={{ marginTop:8, fontSize:11, color:'rgba(255,255,255,0.3)', lineHeight:1.6 }}>iPhone: Teilen ↑ → Home-Bildschirm<br/>Android: ⋮ → App installieren</div>
        </div>
      </div>
    </div>
  )
}
