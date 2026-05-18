import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getTables, createReservation } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

export default function TableApp() {
  const { tenant, loading: tLoading } = useTenant()
  const [tables, setTables] = useState([])
  const [openingHours, setOpeningHours] = useState({})
  const [form, setForm] = useState({ name:'', email:'', phone:'', party_size:'2', date:'', time:'', notes:'' })
  const [availableTimes, setAvailableTimes] = useState([])
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [checkingCapacity, setCheckingCapacity] = useState(false)
  const ac = tenant?.primary_color || '#059669'

  useEffect(() => {
    if (!tenant?.id) return
    getTables(tenant.id).then(setTables)
    supabase.from('opening_hours').select('*').eq('tenant_id', tenant.id)
      .then(({ data }) => {
        const map = {}
        ;(data || []).forEach(h => { map[h.day_of_week] = h })
        setOpeningHours(map)
      })

    // Storno aus E-Mail-Link
    const params = new URLSearchParams(window.location.search)
    const cancelId = params.get('cancel')
    if (cancelId) {
      if (confirm('Reservierung stornieren?')) {
        supabase.from('reservations').update({ status: 'cancelled' }).eq('id', cancelId)
          .then(() => { toast.success('Reservierung storniert ✅'); window.history.replaceState({}, '', window.location.pathname) })
          .catch(() => toast.error('Stornierung fehlgeschlagen'))
      } else {
        window.history.replaceState({}, '', window.location.pathname)
      }
    }
  }, [tenant?.id])

  // Verfügbare Zeiten berechnen wenn Datum gewählt
  useEffect(() => {
    if (!form.date || !tenant?.id) return
    setCheckingCapacity(true)
    const day = new Date(form.date).getDay()
    const hours = openingHours[day]

    if (!hours || !hours.is_open) {
      setAvailableTimes([])
      setCheckingCapacity(false)
      return
    }

    // Zeiten im 30-Minuten-Raster generieren
    const [openH, openM] = hours.open_time.split(':').map(Number)
    const [closeH, closeM] = hours.close_time.split(':').map(Number)
    const openMin = openH * 60 + openM
    const closeMin = closeH * 60 + closeM - 90 // 90 Min vor Schließung = letzter Einlass

    // Bestehende Reservierungen laden
    supabase.from('reservations').select('time, party_size, duration_minutes')
      .eq('tenant_id', tenant.id)
      .eq('date', form.date)
      .neq('status', 'cancelled')
      .then(({ data: existing }) => {
        const times = []
        for (let m = openMin; m <= closeMin; m += 30) {
          const h = String(Math.floor(m/60)).padStart(2,'0')
          const min = String(m%60).padStart(2,'0')
          const timeStr = `${h}:${min}`
          
          // Kapazität prüfen: Sind genug Tische frei?
          const totalCapacity = tables.reduce((s, t) => s + t.capacity, 0)
          const bookedAtTime = (existing || []).filter(r => {
            const rTime = r.time.slice(0,5)
            const rMin = parseInt(rTime.split(':')[0])*60 + parseInt(rTime.split(':')[1])
            const rEnd = rMin + (r.duration_minutes || 90)
            const slotMin = m
            return slotMin >= rMin && slotMin < rEnd
          }).reduce((s, r) => s + r.party_size, 0)

          if (totalCapacity - bookedAtTime >= parseInt(form.party_size)) {
            times.push(timeStr)
          }
        }
        setAvailableTimes(times)
        setCheckingCapacity(false)
      })
  }, [form.date, form.party_size, openingHours, tables])

  const handleReserve = async () => {
    if (!form.name || !form.email || !form.date || !form.time) {
      toast.error('Bitte alle Pflichtfelder ausfüllen'); return
    }
    if (!form.email.includes('@')) { toast.error('Ungültige E-Mail'); return }
    setSaving(true)
    try {
      const reservation = await createReservation({
        tenant_id: tenant.id,
        customer_name: form.name.trim(),
        customer_email: form.email.trim().toLowerCase(),
        customer_phone: form.phone.trim() || null,
        party_size: parseInt(form.party_size) || 2,
        date: form.date,
        time: form.time,
        duration_minutes: 90,
        notes: form.notes.trim() || null,
        status: 'confirmed',
      })

      // E-Mail Bestätigung
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            template_name: 'reservation_confirmation',
            recipient_email: form.email.trim().toLowerCase(),
            tenant_id: tenant.id,
            variables: {
              date: new Date(`${form.date}T12:00`).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long', year:'numeric' }),
              time: form.time,
              party_size: form.party_size,
              restaurant_name: tenant.name || '',
              cancel_url: `${window.location.origin}?cancel=${reservation?.id}`,
            }
          })
        })
      } catch {}

      setDone(true)
    } catch (e) {
      toast.error(e.message)
    }
    setSaving(false)
  }

  const today = new Date().toISOString().split('T')[0]
  const selectedDayHours = form.date ? openingHours[new Date(form.date).getDay()] : null

  if (tLoading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee' }}>
      <div style={{ width:28,height:28,border:`3px solid ${ac}`,borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite' }} />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  )

  if (done) return (
    <div style={{ minHeight:'100vh', fontFamily:'DM Sans,sans-serif', background:'#f5f2ee', padding:24 }}>
      <div style={{ maxWidth:420, margin:'60px auto 0', textAlign:'center' }}>
        <div style={{ fontSize:72,marginBottom:16 }}>🍽️</div>
        <h2 style={{ fontSize:24,fontWeight:800,marginBottom:8,color:'#18160f' }}>Tisch reserviert!</h2>

        <div style={{ background:'#fff', borderRadius:16, padding:20, marginTop:24, marginBottom:24, textAlign:'left', boxShadow:'0 2px 12px rgba(0,0,0,0.06)' }}>
          <div style={{ fontSize:13, fontWeight:700, color:'#6b6560', marginBottom:12 }}>DEINE RESERVIERUNG</div>
          {[
            ['📅 Datum', new Date(form.date+'T12:00').toLocaleDateString('de',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})],
            ['🕐 Uhrzeit', form.time + ' Uhr'],
            ['👥 Personen', form.party_size + ' Personen'],
            ['👤 Name', form.name],
          ].map(([label, value]) => (
            <div key={label} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid rgba(0,0,0,0.05)', fontSize:14 }}>
              <span style={{ color:'#6b6560' }}>{label}</span>
              <span style={{ fontWeight:500 }}>{value}</span>
            </div>
          ))}
        </div>

        <p style={{ fontSize:13, color:'#6b6560', lineHeight:1.6, marginBottom:24 }}>
          Bestätigung gesendet an <strong>{form.email}</strong><br />
          Zum Stornieren antworte einfach auf die Bestätigungs-E-Mail.
        </p>

        <button onClick={()=>{setDone(false);setForm({name:'',email:'',phone:'',party_size:'2',date:'',time:'',notes:''});setAvailableTimes([])}}
          style={{ background:ac,color:'#fff',border:'none',borderRadius:13,padding:'14px 32px',fontSize:15,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans,sans-serif',display:'block',width:'100%' }}>
          Weitere Reservierung
        </button>
      </div>
    </div>
  )

  return (
    <div style={{ maxWidth:480,margin:'0 auto',minHeight:'100vh',fontFamily:'DM Sans,sans-serif',background:'#f5f2ee' }}>
      <Toaster position="bottom-center" />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>

      <div style={{ background:'#1c1b18',color:'#fff',padding:'28px 20px',textAlign:'center' }}>
        {tenant?.logo_url && <img src={tenant.logo_url} style={{ width:52,height:52,borderRadius:12,objectFit:'cover',marginBottom:10 }} />}
        <h1 style={{ fontSize:22,fontWeight:800,marginBottom:4 }}>{tenant?.name}</h1>
        <p style={{ fontSize:14,color:'rgba(255,255,255,0.5)' }}>Tisch online reservieren · Sofortbestätigung</p>
        {tables.length > 0 && (
          <div style={{ display:'flex',justifyContent:'center',gap:16,marginTop:12,fontSize:12,color:'rgba(255,255,255,0.4)' }}>
            <span>🪑 {tables.length} Tische</span>
            <span>👥 bis {tables.reduce((s,t)=>s+t.capacity,0)} Personen</span>
          </div>
        )}
      </div>

      <div style={{ padding:20 }}>
        <div style={{ background:'#fff',borderRadius:16,padding:20,boxShadow:'0 2px 12px rgba(0,0,0,0.07)' }}>
          {/* Name */}
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>Name *</div>
            <input value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))} placeholder="Max Mustermann"
              style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 14px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} />
          </div>
          {/* E-Mail */}
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>E-Mail *</div>
            <input type="email" value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} placeholder="max@gmail.com"
              style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 14px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} />
          </div>
          {/* Telefon */}
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>Telefon</div>
            <input type="tel" value={form.phone} onChange={e=>setForm(p=>({...p,phone:e.target.value}))} placeholder="+49 171 …"
              style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 14px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} />
          </div>
          {/* Personen + Datum */}
          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:14 }}>
            <div>
              <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>Personen *</div>
              <select value={form.party_size} onChange={e=>setForm(p=>({...p,party_size:e.target.value,time:''}))}
                style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 12px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }}>
                {[1,2,3,4,5,6,7,8,9,10].map(n=><option key={n} value={n}>{n} Person{n!==1?'en':''}</option>)}
              </select>
            </div>
            <div>
              <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>Datum *</div>
              <input type="date" value={form.date} min={today} onChange={e=>setForm(p=>({...p,date:e.target.value,time:''}))}
                style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 12px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} />
            </div>
          </div>

          {/* Uhrzeit — dynamisch aus Öffnungszeiten */}
          {form.date && (
            <div style={{ marginBottom:14 }}>
              <div style={{ fontSize:12,color:'#6b6560',marginBottom:8 }}>Uhrzeit *</div>
              {checkingCapacity ? (
                <div style={{ textAlign:'center',padding:16,color:'#888',fontSize:13 }}>Prüfe Verfügbarkeit…</div>
              ) : selectedDayHours && !selectedDayHours.is_open ? (
                <div style={{ background:'rgba(240,64,64,0.08)',borderRadius:10,padding:'12px 14px',fontSize:13,color:'#f04040' }}>
                  An diesem Tag ist das Restaurant geschlossen.
                </div>
              ) : availableTimes.length === 0 ? (
                <div style={{ background:'rgba(240,165,0,0.08)',borderRadius:10,padding:'12px 14px',fontSize:13,color:'#b45309' }}>
                  Keine freien Tische für {form.party_size} Personen an diesem Tag.
                </div>
              ) : (
                <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6 }}>
                  {availableTimes.map(t => (
                    <button key={t} onClick={()=>setForm(p=>({...p,time:t}))}
                      style={{ padding:'10px 4px',borderRadius:9,border:`1.5px solid ${form.time===t?ac:'rgba(0,0,0,0.1)'}`,background:form.time===t?ac:'#f5f5f5',color:form.time===t?'#fff':'#18160f',fontSize:13,fontWeight:500,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Anmerkung */}
          <div style={{ marginBottom:20 }}>
            <div style={{ fontSize:12,color:'#6b6560',marginBottom:5 }}>Anmerkung</div>
            <textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} placeholder="Besondere Anlässe, Allergien, Sonderwünsche…"
              style={{ width:'100%',background:'#f5f5f5',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:10,padding:'11px 14px',fontSize:13,fontFamily:'DM Sans,sans-serif',resize:'none',outline:'none',minHeight:60 }} />
          </div>

          <button onClick={handleReserve} disabled={saving || !form.time}
            style={{ width:'100%',background:saving||!form.time?'#d0ccc8':ac,color:'#fff',border:'none',borderRadius:13,padding:'15px',fontSize:15,fontWeight:700,fontFamily:'DM Sans,sans-serif',cursor:saving||!form.time?'not-allowed':'pointer' }}>
            {saving ? 'Wird reserviert…' : '🍽️ Tisch reservieren'}
          </button>
        </div>
      </div>
    </div>
  )
}
