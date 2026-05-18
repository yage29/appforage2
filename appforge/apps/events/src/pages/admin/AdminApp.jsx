import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getOrganizerEvents, getEventStats, createEvent, updateEvent, createTicketType, scanTicket } from '../../lib/supabase'
import toast from 'react-hot-toast'

const AC = '#7c3aed'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`

export default function EventsAdminApp() {
  const { tenant } = useTenant()
  const [events, setEvents] = useState([])
  const [tab, setTab] = useState('events')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ title:'', description:'', category:'club', venue_name:'', venue_address:'', venue_city:'', starts_at:'', min_age:'18', total_capacity:'', bonus_points_reward:'100', lineup:'' })
  const [ticketTypes, setTicketTypes] = useState([{ name:'Regular', price:'', quantity:'' }])
  const [saving, setSaving] = useState(false)
  const [stats, setStats] = useState({})
  const [scanner, setScanner] = useState({ eventId:'', qr:'', result:null, scanning:false })

  useEffect(() => { if(tenant?.id) loadEvents() }, [tenant?.id])

  const loadEvents = async () => {
    const evs = await getOrganizerEvents(tenant.id)
    setEvents(evs)
    // Stats für jedes Event laden
    const statsMap = {}
    for (const ev of evs) {
      statsMap[ev.id] = await getEventStats(ev.id)
    }
    setStats(statsMap)
  }

  const saveEvent = async () => {
    if (!form.title || !form.venue_name || !form.venue_city || !form.starts_at) {
      toast.error('Titel, Venue, Stadt und Datum erforderlich'); return
    }
    setSaving(true)
    try {
      const eventData = {
        tenant_id: tenant.id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        venue_name: form.venue_name.trim(),
        venue_address: form.venue_address.trim() || null,
        venue_city: form.venue_city.trim(),
        starts_at: new Date(form.starts_at).toISOString(),
        min_age: parseInt(form.min_age) || 18,
        total_capacity: form.total_capacity ? parseInt(form.total_capacity) : null,
        bonus_points_reward: parseInt(form.bonus_points_reward) || 100,
        lineup: form.lineup ? form.lineup.split(',').map(s=>s.trim()).filter(Boolean) : [],
        is_published: false,
      }
      const created = await createEvent(eventData)
      for (let i=0; i<ticketTypes.length; i++) {
        const tt = ticketTypes[i]
        if (tt.name && tt.price && tt.quantity) {
          await createTicketType({ event_id: created.id, name: tt.name, price: parseFloat(tt.price), quantity: parseInt(tt.quantity), sort_order: i })
        }
      }
      await loadEvents()
      setModal(null)
      toast.success('Event erstellt!')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const togglePublish = async (ev) => {
    try {
      await updateEvent(ev.id, { is_published: !ev.is_published })
      setEvents(p => p.map(e => e.id===ev.id ? {...e, is_published:!e.is_published} : e))
      toast.success(ev.is_published ? 'Versteckt' : 'Veröffentlicht')
    } catch(e) { toast.error(e.message) }
  }

  const doScan = async () => {
    if (!scanner.qr || !scanner.eventId) { toast.error('Event und QR-Code eingeben'); return }
    setScanner(p => ({...p, scanning:true}))
    try {
      const result = await scanTicket(scanner.qr, scanner.eventId)
      setScanner(p => ({...p, result, scanning:false}))
    } catch(e) { setScanner(p => ({...p, scanning:false})); toast.error(e.message) }
  }

  if (!tenant) return <div style={{ minHeight:'100vh', background:'#0a0a0f', display:'flex', alignItems:'center', justifyContent:'center', color:'#f0ede8', fontFamily:'DM Sans,sans-serif' }}>App nicht gefunden</div>

  const TABS = [{id:'events',icon:'🎭',label:'Events'},{id:'scanner',icon:'📷',label:'Scanner'},{id:'stats',icon:'📊',label:'Statistik'}]

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#0a0a0f', fontFamily:'DM Sans,sans-serif' }}>
      {/* Sidebar */}
      <div style={{ width:200, background:'#111118', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0, zIndex:50 }}>
        <div style={{ padding:'18px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url && <img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Event Admin</div>
        </div>
        <nav style={{ flex:1, padding:'10px 8px' }}>
          {TABS.map(t => (
            <div key={t.id} onClick={()=>setTab(t.id)} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===t.id?`${AC}15`:'transparent',border:`1px solid ${tab===t.id?`${AC}33`:'transparent'}` }}>
              <span>{t.icon}</span><span style={{ fontSize:13,fontWeight:tab===t.id?600:400,color:tab===t.id?AC:'#9b9690' }}>{t.label}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex:1, marginLeft:200, padding:'24px 28px' }}>
        {tab === 'events' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',letterSpacing:'-0.02em' }}>Events</h1>
              <button onClick={()=>setModal('create')} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Event erstellen</button>
            </div>
            {events.length === 0 ? (
              <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:48,textAlign:'center',color:'#5c5955',fontSize:14 }}>Noch keine Events. Erstelle dein erstes Event!</div>
            ) : events.map(ev => {
              const s = stats[ev.id] || {}
              return (
                <div key={ev.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:20,marginBottom:14 }}>
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14 }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:17,fontWeight:700,color:'#f0ede8',marginBottom:4 }}>{ev.title}</div>
                      <div style={{ fontSize:13,color:'#5c5955' }}>📅 {new Date(ev.starts_at).toLocaleDateString('de',{day:'2-digit',month:'short',year:'numeric'})} · {new Date(ev.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr</div>
                      <div style={{ fontSize:13,color:'#5c5955',marginTop:2 }}>📍 {ev.venue_name}, {ev.venue_city}</div>
                    </div>
                    <div style={{ display:'flex',gap:8,alignItems:'center' }}>
                      <span style={{ background:ev.is_published?'rgba(62,207,142,0.12)':'rgba(255,255,255,0.06)',color:ev.is_published?'#3ecf8e':'#5c5955',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{ev.is_published?'Live':'Entwurf'}</span>
                      <button onClick={()=>togglePublish(ev)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'6px 12px',fontSize:11,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{ev.is_published?'Verstecken':'Veröffentlichen'}</button>
                    </div>
                  </div>
                  <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10 }}>
                    {[['🎫','Verkauft',s.total_sold||0],['✅','Eingecheckt',s.checked_in||0],['💰','Umsatz',fmt(s.revenue||0)],['👥','Kapazität',ev.total_capacity||'∞']].map(([icon,label,val])=>(
                      <div key={label} style={{ background:'rgba(255,255,255,0.03)',borderRadius:10,padding:'10px 12px',textAlign:'center' }}>
                        <div style={{ fontSize:18,marginBottom:4 }}>{icon}</div>
                        <div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>{val}</div>
                        <div style={{ fontSize:10,color:'#5c5955',marginTop:2 }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  {/* Ticket Types */}
                  {(ev.ticket_types||[]).length > 0 && (
                    <div style={{ marginTop:14,borderTop:'1px solid rgba(255,255,255,0.06)',paddingTop:14 }}>
                      <div style={{ fontSize:12,color:'#5c5955',marginBottom:8 }}>TICKET-KATEGORIEN</div>
                      <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
                        {ev.ticket_types.map(tt => (
                          <div key={tt.id} style={{ background:'rgba(255,255,255,0.04)',borderRadius:8,padding:'8px 12px',fontSize:12 }}>
                            <span style={{ color:'#f0ede8',fontWeight:600 }}>{tt.name}</span>
                            <span style={{ color:'#5c5955',marginLeft:8 }}>{fmt(tt.price)}</span>
                            <span style={{ color:'#5c5955',marginLeft:8 }}>{tt.sold}/{tt.quantity}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {tab === 'scanner' && (
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>QR-Code Scanner</h1>
            <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:24,maxWidth:500 }}>
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Event wählen</div>
                <select value={scanner.eventId} onChange={e=>setScanner(p=>({...p,eventId:e.target.value,result:null}))}
                  style={{ width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'10px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}>
                  <option value="">Event auswählen…</option>
                  {events.map(ev=><option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              </div>
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>QR-Code eingeben</div>
                <input value={scanner.qr} onChange={e=>setScanner(p=>({...p,qr:e.target.value,result:null}))} placeholder="QR-Code scannen oder eingeben…"
                  style={{ width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'10px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}
                  onKeyDown={e=>e.key==='Enter'&&doScan()} />
              </div>
              <button onClick={doScan} disabled={scanner.scanning}
                style={{ width:'100%',background:AC,color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
                {scanner.scanning?'Prüfe…':'✓ Ticket prüfen'}
              </button>
              {scanner.result && (
                <div style={{ marginTop:16,background:scanner.result.result==='valid'?'rgba(62,207,142,0.1)':'rgba(240,64,64,0.1)',border:`1px solid ${scanner.result.result==='valid'?'rgba(62,207,142,0.25)':'rgba(240,64,64,0.25)'}`,borderRadius:10,padding:16,textAlign:'center' }}>
                  <div style={{ fontSize:36,marginBottom:8 }}>{scanner.result.result==='valid'?'✅':scanner.result.result==='already_used'?'⚠️':'❌'}</div>
                  <div style={{ fontSize:16,fontWeight:700,color:scanner.result.result==='valid'?'#3ecf8e':'#f04040',marginBottom:4 }}>{scanner.result.message}</div>
                  {scanner.result.ticket && <div style={{ fontSize:13,color:'#9b9690' }}>{scanner.result.ticket.buyer_name} · {scanner.result.ticket.ticket_types?.name}</div>}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'stats' && (
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>Statistiken</h1>
            
          <QRCodeSection tenant={tenant} />
          <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:12,marginBottom:20 }}>
              {[
                ['🎭','Events gesamt',events.length],
                ['📅','Live Events',events.filter(e=>e.is_published).length],
                ['🎫','Tickets gesamt',Object.values(stats).reduce((s,x)=>s+(x.total_sold||0),0)],
                ['💰','Gesamtumsatz',fmt(Object.values(stats).reduce((s,x)=>s+(x.revenue||0),0))],
              ].map(([icon,label,val])=>(
                <div key={label} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:20,textAlign:'center' }}>
                  <div style={{ fontSize:28,marginBottom:8 }}>{icon}</div>
                  <div style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:4 }}>{val}</div>
                  <div style={{ fontSize:11,color:'#5c5955',textTransform:'uppercase',letterSpacing:'0.05em' }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create Event Modal */}
      {modal === 'create' && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.85)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:20,width:560,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto' }}>
            <div style={{ padding:'20px 24px',borderBottom:'1px solid rgba(255,255,255,0.07)',display:'flex',justifyContent:'space-between' }}>
              <div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>Event erstellen</div>
              <button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button>
            </div>
            <div style={{ padding:24 }}>
              {[
                ['title','Titel *','z.B. Summer Night Festival','text'],
                ['venue_name','Venue *','Club/Halle/Location','text'],
                ['venue_address','Adresse','Straße und Hausnummer','text'],
                ['venue_city','Stadt *','Stuttgart','text'],
                ['starts_at','Datum & Uhrzeit *','','datetime-local'],
                ['min_age','Mindestalter','18','number'],
                ['total_capacity','Kapazität (optional)','500','number'],
                ['lineup','Line-Up (komma-getrennt)','DJ Snake, Martin Garrix','text'],
              ].map(([k,l,p,t])=>(
                <div key={k} style={{ marginBottom:12 }}>
                  <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div>
                  <input type={t} value={form[k]||''} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p}
                    style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                </div>
              ))}
              <div style={{ marginBottom:12 }}>
                <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Beschreibung</div>
                <textarea value={form.description||''} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Event-Beschreibung…"
                  style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',resize:'none',minHeight:60 }} />
              </div>
              <div style={{ fontSize:13,fontWeight:600,color:'#f0ede8',marginBottom:10,marginTop:16 }}>Ticket-Kategorien</div>
              {ticketTypes.map((tt,i)=>(
                <div key={i} style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr auto',gap:8,marginBottom:8,alignItems:'center' }}>
                  <input value={tt.name} onChange={e=>{const n=[...ticketTypes];n[i].name=e.target.value;setTicketTypes(n)}} placeholder="Name (z.B. VIP)"
                    style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'8px 10px',fontSize:12,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                  <input type="number" value={tt.price} onChange={e=>{const n=[...ticketTypes];n[i].price=e.target.value;setTicketTypes(n)}} placeholder="€ Preis"
                    style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'8px 10px',fontSize:12,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                  <input type="number" value={tt.quantity} onChange={e=>{const n=[...ticketTypes];n[i].quantity=e.target.value;setTicketTypes(n)}} placeholder="Anzahl"
                    style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'8px 10px',fontSize:12,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                  {ticketTypes.length>1&&<button onClick={()=>setTicketTypes(p=>p.filter((_,j)=>j!==i))} style={{ background:'none',border:'none',color:'rgba(240,64,64,0.6)',cursor:'pointer',fontSize:16 }}>×</button>}
                </div>
              ))}
              <button onClick={()=>setTicketTypes(p=>[...p,{name:'',price:'',quantity:''}])} style={{ fontSize:12,color:AC,background:'none',border:'none',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Kategorie hinzufügen</button>
              <div style={{ display:'flex',gap:10,justifyContent:'flex-end',paddingTop:16,borderTop:'1px solid rgba(255,255,255,0.07)',marginTop:16 }}>
                <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
                <button onClick={saveEvent} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',opacity:saving?0.7:1,fontFamily:'DM Sans,sans-serif' }}>{saving?'Wird gespeichert…':'Event erstellen'}</button>
              </div>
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
