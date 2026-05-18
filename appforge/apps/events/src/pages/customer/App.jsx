import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getEvents, getEvent, buyTicket, getUserTickets } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => `€ ${Number(n).toFixed(2)}`
const fmtDate = d => new Date(d).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long', year:'numeric' })
const fmtTime = d => new Date(d).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' })

export default function EventsApp() {
  const { tenant, loading: tLoading } = useTenant()
  const [events, setEvents] = useState([])
  const [screen, setScreen] = useState('list') // list | detail | tickets | buy | confirm
  const [selected, setSelected] = useState(null)
  const [selectedType, setSelectedType] = useState(null)
  const [qty, setQty] = useState(1)
  const [form, setForm] = useState({ name:'', email:'' })
  const [myTickets, setMyTickets] = useState([])
  const [myEmail, setMyEmail] = useState('')
  const [buying, setBuying] = useState(false)
  const [boughtTicket, setBoughtTicket] = useState(null)
  const [paying, setPaying] = useState(false)
  const ac = tenant?.primary_color || '#7c3aed'

  useEffect(() => {
    if (!tenant?.id) return
    getEvents(tenant.id).then(setEvents)
  }, [tenant?.id])

  const openEvent = async (ev) => {
    const detail = await getEvent(ev.id)
    setSelected(detail)
    setScreen('detail')
  }

  const startBuy = (type) => {
    setSelectedType(type)
    setQty(1)
    setForm({ name:'', email: myEmail })
    setScreen('buy')
  }

  const handleBuy = async () => {
    if (!form.name || !form.email.includes('@')) { toast.error('Name und E-Mail eingeben'); return }
    if (qty < 1 || qty > (selectedType.max_per_person || 4)) { toast.error('Ungültige Anzahl'); return }
    setBuying(true)
    try {
      const total = selectedType.price * qty
      
      // Ticket erstellen
      const ticket = await buyTicket({
        tenant_id: tenant.id,
        event_id: selected.id,
        ticket_type_id: selectedType.id,
        buyer_name: form.name.trim(),
        buyer_email: form.email.trim().toLowerCase(),
        quantity: qty,
        unit_price: selectedType.price,
        total_price: total,
        payment_method: selectedType.price > 0 ? 'stripe' : 'free',
        status: selectedType.price === 0 ? 'paid' : 'pending',
      })

      // Wenn Preis > 0: Echter Stripe Hosted Checkout
      if (selectedType.price > 0) {
        setPaying(true)
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        
        const res = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            amount_cents: Math.round(total * 100),
            email: form.email.trim().toLowerCase(),
            description: `${qty}× ${selectedType.name} — ${selected.title}`,
            slug: tenant.id,
            // Ticket-ID im Metadata für Webhook
            ticket_id: ticket.id,
          })
        })
        const sc = await res.json()
        setPaying(false)
        
        if (sc.error) throw new Error(sc.error)
        
        if (sc.url) {
          // Redirect zu Stripe → nach Zahlung kommt Webhook → Ticket wird auf 'paid' gesetzt
          window.location.href = sc.url
          return
        }
      }

      setMyEmail(form.email.trim().toLowerCase())
      setBoughtTicket(ticket)

      // E-Mail-Ticket senden
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            template_name: 'ticket_confirmation',
            recipient_email: form.email.trim().toLowerCase(),
            tenant_id: tenant.id,
            variables: {
              buyer_name: form.name.trim(),
              event_title: selected?.title || '',
              event_date: selected?.starts_at ? new Date(selected.starts_at).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long', year:'numeric' }) : '',
              event_time: selected?.starts_at ? new Date(selected.starts_at).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' }) + ' Uhr' : '',
              venue: selected?.venue_name || '',
              ticket_type: selectedType?.name || '',
              quantity: String(qty),
              total: (selectedType?.price * qty).toFixed(2) + ' €',
              ticket_number: ticket?.ticket_number || '',
              qr_code: ticket?.qr_code || '',
            }
          })
        })
      } catch {} // E-Mail optional

      setScreen('confirm')
    } catch (e) {
      if (e.message?.includes('unique') || e.message?.includes('already')) {
        toast.error('Du hast bereits ein Ticket für dieses Event')
      } else {
        toast.error(e.message)
      }
    }
    setBuying(false)
    setPaying(false)
  }

  const loadMyTickets = async () => {
    if (!myEmail.includes('@')) { toast.error('Gültige E-Mail eingeben'); return }
    const tickets = await getUserTickets(myEmail, tenant.id)
    setMyTickets(tickets)
    setScreen('tickets')
  }

  if (tLoading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#06060a' }}>
      <div style={{ width:32, height:32, border:`3px solid ${ac}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  )

  return (
    <div style={{ maxWidth:440, margin:'0 auto', minHeight:'100vh', background:'#06060a', color:'#f0ede8', fontFamily:'DM Sans,sans-serif' }}>
      <Toaster position="bottom-center" />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}} @keyframes up{from{transform:translateY(10px);opacity:0}to{transform:translateY(0);opacity:1}}'}</style>

      {/* Header */}
      <div style={{ padding:'24px 20px 20px', background:`linear-gradient(180deg,${ac}18 0%,transparent 100%)`, borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
          {tenant?.logo_url ? <img src={tenant.logo_url} style={{ width:48,height:48,borderRadius:12,objectFit:'cover' }} /> : <div style={{ width:48,height:48,borderRadius:12,background:`${ac}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22 }}>🎭</div>}
          <div><h1 style={{ fontSize:20,fontWeight:800,margin:0,letterSpacing:'-0.02em' }}>{tenant?.name}</h1><p style={{ fontSize:13,color:'rgba(255,255,255,0.4)',margin:0,marginTop:2 }}>Events & Tickets</p></div>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {[['list','🎭 Events'],['tickets','🎫 Meine Tickets']].map(([k,l]) => (
            <button key={k} onClick={() => k==='tickets' ? (screen!=='tickets'&&myEmail?loadMyTickets():setScreen('tickets_email')) : setScreen('list')}
              style={{ flex:1, padding:'9px', borderRadius:10, border:`1px solid ${screen===k||screen===k+'_email'?ac:'rgba(255,255,255,0.1)'}`, background:screen===k?`${ac}22`:'transparent', color:screen===k?ac:'rgba(255,255,255,0.5)', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding:'16px 16px 40px' }}>

        {/* EVENTS LISTE */}
        {screen === 'list' && (
          events.length === 0 ? (
            <div style={{ textAlign:'center', paddingTop:60 }}>
              <div style={{ fontSize:56,marginBottom:16 }}>🎭</div>
              <div style={{ fontSize:16,fontWeight:600,marginBottom:8 }}>Keine Events geplant</div>
              <div style={{ fontSize:14,color:'rgba(255,255,255,0.3)' }}>Schau bald wieder vorbei!</div>
            </div>
          ) : events.map(ev => (
            <div key={ev.id} onClick={() => openEvent(ev)} style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, marginBottom:14, overflow:'hidden', cursor:'pointer', animation:'up 0.3s ease' }}
              onMouseEnter={e=>e.currentTarget.style.borderColor=`${ac}44`}
              onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(255,255,255,0.07)'}>
              {ev.cover_url && <div style={{ height:160, overflow:'hidden' }}><img src={ev.cover_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} /></div>}
              <div style={{ padding:18 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:17,fontWeight:700,marginBottom:4 }}>{ev.title}</div>
                    <div style={{ fontSize:13,color:'rgba(255,255,255,0.4)' }}>📅 {fmtDate(ev.starts_at)} · {fmtTime(ev.starts_at)}</div>
                    <div style={{ fontSize:13,color:'rgba(255,255,255,0.4)',marginTop:2 }}>📍 {ev.venue_name}, {ev.venue_city}</div>
                  </div>
                  <div style={{ background:`${ac}22`,border:`1px solid ${ac}44`,borderRadius:20,padding:'4px 12px',fontSize:11,color:ac,fontWeight:700,flexShrink:0,marginLeft:8 }}>Tickets →</div>
                </div>
                {(ev.ticket_types||[]).length > 0 && (
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:8 }}>
                    {ev.ticket_types.slice(0,3).map(tt => (
                      <span key={tt.id} style={{ background:'rgba(255,255,255,0.06)',borderRadius:20,padding:'4px 10px',fontSize:12,color:'rgba(255,255,255,0.6)' }}>
                        {tt.name} · {fmt(tt.price)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* EVENT DETAIL */}
        {screen === 'detail' && selected && (
          <div style={{ animation:'up 0.3s ease' }}>
            <button onClick={() => setScreen('list')} style={{ background:'none',border:'none',color:ac,cursor:'pointer',fontSize:14,marginBottom:16,fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            {selected.cover_url && <img src={selected.cover_url} style={{ width:'100%',borderRadius:16,marginBottom:20,maxHeight:200,objectFit:'cover' }} />}
            <h2 style={{ fontSize:22,fontWeight:800,marginBottom:8,letterSpacing:'-0.02em' }}>{selected.title}</h2>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:20 }}>
              {[['📅','Datum',`${fmtDate(selected.starts_at)}`],['🕐','Uhrzeit',`${fmtTime(selected.starts_at)} Uhr`],['📍','Location',`${selected.venue_name}`],['🏙️','Stadt',`${selected.venue_city}`]].map(([i,l,v])=>(
                <div key={l} style={{ background:'rgba(255,255,255,0.04)',borderRadius:12,padding:14 }}>
                  <div style={{ fontSize:20,marginBottom:6 }}>{i}</div>
                  <div style={{ fontSize:11,color:'rgba(255,255,255,0.4)',marginBottom:2 }}>{l}</div>
                  <div style={{ fontSize:13,fontWeight:500 }}>{v}</div>
                </div>
              ))}
            </div>
            {selected.description && <p style={{ fontSize:14,color:'rgba(255,255,255,0.6)',lineHeight:1.7,marginBottom:20 }}>{selected.description}</p>}
            {selected.min_age && <div style={{ background:'rgba(240,165,0,0.1)',border:'1px solid rgba(240,165,0,0.2)',borderRadius:10,padding:'10px 14px',fontSize:13,color:'#f0a500',marginBottom:20 }}>🔞 Mindestalter: {selected.min_age} Jahre</div>}

            <div style={{ fontSize:14,fontWeight:700,marginBottom:12 }}>Tickets wählen</div>
            {(selected.ticket_types||[]).map(tt => {
              const spotsLeft = tt.quantity - (tt.sold || 0)
              const isSoldOut = spotsLeft <= 0
              return (
                <div key={tt.id} style={{ background:'rgba(255,255,255,0.04)',border:`1px solid ${isSoldOut?'rgba(255,255,255,0.05)':`${ac}33`}`,borderRadius:14,padding:18,marginBottom:12,opacity:isSoldOut?0.5:1 }}>
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10 }}>
                    <div>
                      <div style={{ fontSize:15,fontWeight:700,marginBottom:4 }}>{tt.name}</div>
                      {(tt.perks||[]).length>0&&<div style={{ fontSize:12,color:'rgba(255,255,255,0.4)' }}>{tt.perks.join(' · ')}</div>}
                    </div>
                    <div style={{ textAlign:'right' }}>
                      <div style={{ fontSize:18,fontWeight:800,color:ac }}>{fmt(tt.price)}</div>
                      <div style={{ fontSize:11,color:spotsLeft<=10?'#f0a500':'rgba(255,255,255,0.3)',marginTop:2 }}>{isSoldOut?'Ausverkauft':`${spotsLeft} verfügbar`}</div>
                    </div>
                  </div>
                  <button onClick={() => !isSoldOut && startBuy(tt)} disabled={isSoldOut}
                    style={{ width:'100%',background:isSoldOut?'rgba(255,255,255,0.05)':ac,color:isSoldOut?'rgba(255,255,255,0.3)':'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:700,cursor:isSoldOut?'not-allowed':'pointer',fontFamily:'DM Sans,sans-serif' }}>
                    {isSoldOut ? 'Ausverkauft' : 'Ticket kaufen'}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* TICKET KAUFEN */}
        {screen === 'buy' && selectedType && (
          <div style={{ animation:'up 0.3s ease' }}>
            <button onClick={() => setScreen('detail')} style={{ background:'none',border:'none',color:ac,cursor:'pointer',fontSize:14,marginBottom:16,fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <div style={{ background:`${ac}12`,border:`1px solid ${ac}33`,borderRadius:14,padding:16,marginBottom:20 }}>
              <div style={{ fontSize:15,fontWeight:700,marginBottom:4 }}>{selectedType.name}</div>
              <div style={{ fontSize:13,color:'rgba(255,255,255,0.5)' }}>{selected?.title}</div>
            </div>
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:12,color:'rgba(255,255,255,0.4)',marginBottom:8 }}>Anzahl</div>
              <div style={{ display:'flex',alignItems:'center',gap:16 }}>
                <button onClick={()=>setQty(q=>Math.max(1,q-1))} style={{ width:36,height:36,borderRadius:'50%',border:`1px solid ${ac}`,background:'transparent',color:ac,fontSize:20,cursor:'pointer' }}>−</button>
                <span style={{ fontSize:20,fontWeight:700,minWidth:30,textAlign:'center' }}>{qty}</span>
                <button onClick={()=>setQty(q=>Math.min(selectedType.max_per_person||4,q+1))} style={{ width:36,height:36,borderRadius:'50%',border:'none',background:ac,color:'#fff',fontSize:20,cursor:'pointer' }}>+</button>
                <span style={{ fontSize:14,color:'rgba(255,255,255,0.4)' }}>max. {selectedType.max_per_person||4}</span>
              </div>
            </div>
            {[['name','Dein Name *','Max Mustermann','text'],['email','E-Mail *','max@gmail.com','email']].map(([k,l,p,t]) => (
              <div key={k} style={{ marginBottom:14 }}>
                <div style={{ fontSize:12,color:'rgba(255,255,255,0.4)',marginBottom:6 }}>{l}</div>
                <input type={t} value={form[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p}
                  style={{ width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.12)',borderRadius:10,padding:'12px 14px',fontSize:14,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
              </div>
            ))}
            <div style={{ background:'rgba(255,255,255,0.04)',borderRadius:12,padding:14,marginBottom:20 }}>
              <div style={{ display:'flex',justifyContent:'space-between',fontSize:14,marginBottom:6 }}><span style={{ color:'rgba(255,255,255,0.5)' }}>{qty}× {selectedType.name}</span><span>{fmt(selectedType.price*qty)}</span></div>
              <div style={{ display:'flex',justifyContent:'space-between',fontSize:16,fontWeight:700,color:ac }}><span>Gesamt</span><span>{fmt(selectedType.price*qty)}</span></div>
            </div>
            {selectedType.price > 0 && (
              <div style={{ background:'rgba(62,207,142,0.08)',border:'1px solid rgba(62,207,142,0.2)',borderRadius:10,padding:'10px 14px',fontSize:12,color:'#3ecf8e',marginBottom:16 }}>
                🔒 Sichere Zahlung via Stripe · Sofortbestätigung
              </div>
            )}
            <button onClick={handleBuy} disabled={buying||paying}
              style={{ width:'100%',background:buying||paying?'rgba(124,58,237,0.4)':ac,color:'#000',border:'none',borderRadius:14,padding:'16px',fontSize:16,fontWeight:800,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
              {paying?'Zahlung wird verarbeitet…':buying?'Ticket wird erstellt…':selectedType.price>0?`💳 Jetzt kaufen · ${fmt(selectedType.price*qty)}`:'✅ Gratis Ticket sichern'}
            </button>
          </div>
        )}

        {/* BESTÄTIGUNG */}
        {screen === 'confirm' && boughtTicket && (
          <div style={{ textAlign:'center', paddingTop:30, animation:'up 0.3s ease' }}>
            <div style={{ fontSize:72,marginBottom:16 }}>🎉</div>
            <h2 style={{ fontSize:24,fontWeight:800,marginBottom:8 }}>Ticket gesichert!</h2>
            <p style={{ fontSize:14,color:'rgba(255,255,255,0.5)',lineHeight:1.7,marginBottom:24 }}>
              Ticket-Nr: <strong style={{ color:'#f0ede8' }}>{boughtTicket.ticket_number}</strong><br />
              Bestätigung an {boughtTicket.buyer_email}
            </p>
            <div style={{ background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.08)',borderRadius:16,padding:20,marginBottom:24,textAlign:'left' }}>
              <div style={{ fontSize:12,color:'rgba(255,255,255,0.4)',marginBottom:4 }}>QR-CODE</div>
              <div style={{ fontSize:11,color:ac,fontFamily:'monospace',wordBreak:'break-all' }}>{boughtTicket.qr_code}</div>
            </div>
            <button onClick={() => setScreen('list')} style={{ background:ac,color:'#fff',border:'none',borderRadius:14,padding:'14px 32px',fontSize:15,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
              Weitere Events ansehen
            </button>
          </div>
        )}

        {/* MEINE TICKETS - EMAIL EINGABE */}
        {screen === 'tickets_email' && (
          <div>
            <h2 style={{ fontSize:18,fontWeight:700,marginBottom:16 }}>Meine Tickets</h2>
            <div style={{ background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.08)',borderRadius:14,padding:20 }}>
              <div style={{ fontSize:13,color:'rgba(255,255,255,0.5)',marginBottom:14 }}>Gib deine E-Mail ein um deine Tickets zu sehen</div>
              <input type="email" value={myEmail} onChange={e=>setMyEmail(e.target.value)} placeholder="deine@email.de" onKeyDown={e=>e.key==='Enter'&&loadMyTickets()}
                style={{ width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.12)',borderRadius:10,padding:'12px 14px',fontSize:14,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',marginBottom:12 }} />
              <button onClick={loadMyTickets} style={{ width:'100%',background:ac,color:'#fff',border:'none',borderRadius:10,padding:'12px',fontSize:14,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Tickets laden →</button>
            </div>
          </div>
        )}

        {/* MEINE TICKETS */}
        {screen === 'tickets' && (
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16 }}>
              <h2 style={{ fontSize:18,fontWeight:700,margin:0 }}>Meine Tickets</h2>
              <button onClick={()=>setScreen('tickets_email')} style={{ background:'none',border:'none',color:'rgba(255,255,255,0.3)',cursor:'pointer',fontSize:12,fontFamily:'DM Sans,sans-serif' }}>Andere E-Mail</button>
            </div>
            {myTickets.length === 0 ? (
              <div style={{ textAlign:'center',paddingTop:40,color:'rgba(255,255,255,0.3)' }}>Keine Tickets für {myEmail}</div>
            ) : myTickets.map(t => (
              <div key={t.id} style={{ background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.08)',borderRadius:16,padding:18,marginBottom:14 }}>
                <div style={{ display:'flex',justifyContent:'space-between',marginBottom:10 }}>
                  <div><div style={{ fontSize:15,fontWeight:700 }}>{t.events?.title}</div><div style={{ fontSize:12,color:'rgba(255,255,255,0.4)',marginTop:2 }}>{t.ticket_types?.name}</div></div>
                  <span style={{ background:t.status==='paid'?'rgba(62,207,142,0.12)':'rgba(240,165,0,0.12)',color:t.status==='paid'?'#3ecf8e':'#f0a500',fontSize:11,fontWeight:700,padding:'4px 10px',borderRadius:6 }}>{t.status==='paid'?'✅ Bezahlt':'⏳ Ausstehend'}</span>
                </div>
                {t.events && <div style={{ fontSize:12,color:'rgba(255,255,255,0.4)',marginBottom:10 }}>📅 {fmtDate(t.events.starts_at)} · 📍 {t.events.venue_city}</div>}
                <div style={{ background:'rgba(255,255,255,0.03)',borderRadius:10,padding:'10px 12px',fontSize:11,color:ac,fontFamily:'monospace',wordBreak:'break-all' }}>
                  QR: {t.qr_code}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
