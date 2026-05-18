import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getReservations, updateReservationStatus, getTables, createReservation } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'

const AC = '#059669'

export default function TableAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('reservations')
  const [reservations, setReservations] = useState([])
  const [tables, setTables] = useState([])
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [saving, setSaving] = useState(null)

  useEffect(() => { if(tenant?.id) load() }, [tenant?.id, date])

  const load = async () => {
    const [r, t] = await Promise.all([getReservations(tenant.id, date), getTables(tenant.id)])
    setReservations(r); setTables(t)
  }

  const updateStatus = async (id, status) => {
    setSaving(id)
    try {
      await updateReservationStatus(id, status)
      setReservations(p => p.map(r => r.id===id ? {...r, status} : r))
      toast.success('Status aktualisiert')
    } catch(e) { toast.error(e.message) }
    setSaving(null)
  }

  const addTable = async () => {
    const name = prompt('Tischname (z.B. Tisch 1 oder Terrasse A):')
    const cap = prompt('Kapazität (Anzahl Personen):')
    if (!name || !cap) return
    try {
      const { data, error } = await supabase.from('restaurant_tables').insert({ tenant_id: tenant.id, name: name.trim(), capacity: parseInt(cap) }).select().single()
      if (error) throw error
      setTables(p => [...p, data]); toast.success('Tisch angelegt')
    } catch(e) { toast.error(e.message) }
  }

  if (!tenant) return <div style={{ minHeight:'100vh', background:'#0a0a0f', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontFamily:'DM Sans,sans-serif' }}>Laden…</div>

  const STATUS = { confirmed:'#3ecf8e', cancelled:'#f04040', seated:'#4da6ff', completed:'#9b9690', pending:'#f0a500', no_show:'#f04040' }
  const NEXT = { confirmed:'seated', seated:'completed', pending:'confirmed' }
  const NEXT_LABEL = { confirmed:'✓ Eingecheckt', seated:'✓ Abgeschlossen', pending:'✓ Bestätigen' }

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#0a0a0f', fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200, background:'#111118', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0 }}>
        <div style={{ padding:'18px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url && <img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Reservierungen</div>
        </div>
        <nav style={{ flex:1, padding:'10px 8px' }}>
          {[['reservations','📅','Reservierungen'],['tables','🪑','Tische']].map(([k,i,l])=>(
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
        {tab === 'reservations' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Reservierungen</h1>
              <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{ background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'8px 12px',fontSize:13,color:'#f0ede8',outline:'none' }} />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
              {[['📋','Gesamt',reservations.length],['✅','Bestätigt',reservations.filter(r=>r.status==='confirmed').length],['🪑','Sitzt',reservations.filter(r=>r.status==='seated').length],['👥','Personen',reservations.reduce((s,r)=>s+r.party_size,0)]].map(([i,l,v])=>(
                <div key={l} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:16,textAlign:'center' }}>
                  <div style={{ fontSize:22,marginBottom:6 }}>{i}</div><div style={{ fontSize:20,fontWeight:700,color:'#f0ede8' }}>{v}</div><div style={{ fontSize:11,color:'#5c5955' }}>{l}</div>
                </div>
              ))}
            </div>
            {reservations.length === 0 ? (
              <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Keine Reservierungen für diesen Tag</div>
            ) : reservations.map(r => (
              <div key={r.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18,marginBottom:12,display:'flex',alignItems:'center',gap:16 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:15,fontWeight:600,color:'#f0ede8',marginBottom:2 }}>{r.customer_name}</div>
                  <div style={{ fontSize:13,color:'#5c5955' }}>🕐 {String(r.time).slice(0,5)} Uhr · 👥 {r.party_size} Personen · 📞 {r.customer_phone}</div>
                  {r.restaurant_tables?.name && <div style={{ fontSize:12,color:'#9b9690',marginTop:2 }}>🪑 {r.restaurant_tables.name} (max. {r.restaurant_tables.capacity})</div>}
                  {r.notes && <div style={{ fontSize:12,color:'#9b9690',marginTop:4 }}>📝 {r.notes}</div>}
                </div>
                <div style={{ display:'flex',flexDirection:'column',gap:6,alignItems:'flex-end' }}>
                  <span style={{ background:`${STATUS[r.status]||'#9b9690'}18`,color:STATUS[r.status]||'#9b9690',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{r.status}</span>
                  {NEXT[r.status] && <button onClick={()=>updateStatus(r.id,NEXT[r.status])} disabled={saving===r.id} style={{ background:AC,color:'#fff',border:'none',borderRadius:8,padding:'6px 12px',fontSize:11,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{NEXT_LABEL[r.status]}</button>}
                  <button onClick={()=>updateStatus(r.id,'cancelled')} style={{ background:'rgba(240,64,64,0.1)',color:'#f04040',border:'1px solid rgba(240,64,64,0.2)',borderRadius:8,padding:'4px 10px',fontSize:10,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Stornieren</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'tables' && (
          <div>
            
          <QRCodeSection tenant={tenant} />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Tische verwalten</h1>
              <button onClick={addTable} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Tisch anlegen</button>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:14 }}>
              {tables.map(t => (
                <div key={t.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:20,textAlign:'center' }}>
                  <div style={{ fontSize:36,marginBottom:10 }}>🪑</div>
                  <div style={{ fontSize:15,fontWeight:600,color:'#f0ede8',marginBottom:4 }}>{t.name}</div>
                  <div style={{ fontSize:13,color:'#5c5955' }}>👥 max. {t.capacity} Personen</div>
                  {t.location && <div style={{ fontSize:12,color:'#5c5955',marginTop:2 }}>📍 {t.location}</div>}
                </div>
              ))}
              {tables.length === 0 && <div style={{ gridColumn:'1/-1',textAlign:'center',padding:40,color:'#5c5955' }}>Noch keine Tische. Klicke auf "+ Tisch anlegen".</div>}
            </div>
          </div>
        )}
      </div>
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
