import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getServices, getStaffMembers, getAvailableSlots, createBooking } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => n ? `€ ${Number(n).toFixed(2)}` : 'Kostenlos'

export default function App() {
  const { tenant, loading: tLoading } = useTenant()
  const [services, setServices] = useState([])
  const [staff, setStaff] = useState([])
  const [step, setStep] = useState(1) // 1=Service, 2=Staff, 3=DateTime, 4=Contact, 5=Done
  const [selected, setSelected] = useState({ service: null, staff: null, date: '', time: '', slots: [] })
  const [form, setForm] = useState({ name: '', email: '', phone: '', notes: '' })
  const [booking, setBooking] = useState(null)
  const [saving, setSaving] = useState(false)
  const accent = tenant?.primary_color || '#7c3aed'

  useEffect(() => {
    if (!tenant?.id) return
    Promise.all([getServices(tenant.id), getStaffMembers(tenant.id)])
      .then(([s, m]) => { setServices(s); setStaff(m) })

    // Storno-Link aus URL verarbeiten
    const params = new URLSearchParams(window.location.search)
    const cancelId = params.get('cancel_booking')
    if (cancelId) {
      if (confirm('Möchtest du diesen Termin wirklich stornieren?')) {
        import('../../lib/supabase').then(({ supabase }) => {
          supabase.from('bookings').update({ status: 'cancelled' }).eq('id', cancelId)
            .then(() => { toast.success('Termin storniert'); window.history.replaceState({}, '', window.location.pathname) })
            .catch(() => toast.error('Stornierung fehlgeschlagen'))
        })
      } else {
        window.history.replaceState({}, '', window.location.pathname)
      }
    }
  }, [tenant?.id])

  const loadSlots = async (date) => {
    if (!selected.service || !selected.staff || !date) return
    const slots = await getAvailableSlots(tenant.id, selected.service.id, selected.staff.id, date)
    setSelected(p => ({ ...p, date, slots, time: '' }))
  }

  const handleBook = async () => {
    if (!form.name || !form.email) { toast.error('Name und E-Mail erforderlich'); return }
    setSaving(true)
    try {
      const starts = new Date(`${selected.date}T${selected.time}`)
      const ends = new Date(starts.getTime() + (selected.service.duration_minutes || 60) * 60000)
      const b = await createBooking({
        tenant_id: tenant.id,
        service_id: selected.service.id,
        staff_id: selected.staff?.id,
        customer_name: form.name.trim(),
        customer_email: form.email.trim(),
        customer_phone: form.phone.trim() || null,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        notes: form.notes.trim() || null,
        price: selected.service.price,
        status: 'confirmed',
      })
      setBooking(b)

      // E-Mail Bestätigung via Notification Engine
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            template_name: 'booking_confirmation',
            recipient_email: form.email.trim(),
            tenant_id: tenant.id,
            variables: {
              service_name: selected.service?.name || '',
              date: new Date(`${selected.date}T${selected.time}`).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long', year:'numeric' }),
              time: selected.time,
              staff_name: selected.staff?.name || 'Nächster verfügbarer Mitarbeiter',
              cancel_url: `${window.location.origin}?cancel_booking=${b.id}`,
            }
          })
        })
      } catch {} // E-Mail optional - weiter wenn Fehler

      setStep(5)
    } catch (e) { toast.error(e.message) }
    setSaving(false)
  }

  if (tLoading) return <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0a0f' }}><div style={{ width:32, height:32, border:`3px solid ${accent}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /></div>

  return (
    <div style={{ maxWidth:480, margin:'0 auto', minHeight:'100vh', fontFamily:'DM Sans,sans-serif', background:'#f5f5f8' }}>
      <Toaster position="bottom-center" />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>

      {/* Header */}
      <div style={{ background:'#0a0a0f', color:'#fff', padding:'24px 20px', textAlign:'center' }}>
        {tenant?.logo_url && <img src={tenant.logo_url} style={{ width:56, height:56, borderRadius:14, objectFit:'cover', marginBottom:12 }} />}
        <h1 style={{ fontSize:22, fontWeight:800, margin:0 }}>{tenant?.name || 'Terminbuchung'}</h1>
        <p style={{ fontSize:14, color:'rgba(255,255,255,0.5)', marginTop:4 }}>Online-Buchung · Sofortbestätigung</p>
        {/* Steps */}
        <div style={{ display:'flex', justifyContent:'center', gap:4, marginTop:16 }}>
          {[1,2,3,4].map(s => <div key={s} style={{ width:32, height:3, borderRadius:2, background:step>=s?accent:'rgba(255,255,255,0.2)', transition:'background 0.3s' }} />)}
        </div>
      </div>

      <div style={{ padding:20 }}>
        {/* Step 1: Service wählen */}
        {step === 1 && (
          <div>
            <h2 style={{ fontSize:18, fontWeight:700, marginBottom:16 }}>Leistung wählen</h2>
            {services.length === 0 ? <p style={{ color:'#888', textAlign:'center', padding:40 }}>Keine Leistungen verfügbar</p>
            : services.map(s => (
              <div key={s.id} onClick={() => { setSelected(p=>({...p,service:s})); setStep(2) }}
                style={{ background:'#fff', borderRadius:14, padding:16, marginBottom:12, cursor:'pointer', border:`2px solid ${selected.service?.id===s.id?accent:'transparent'}`, boxShadow:'0 1px 4px rgba(0,0,0,0.06)', transition:'all 0.15s' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <div style={{ fontSize:16, fontWeight:700, marginBottom:4 }}>{s.name}</div>
                    {s.description && <div style={{ fontSize:13, color:'#6b6560', marginBottom:6 }}>{s.description}</div>}
                    <div style={{ fontSize:13, color:'#888' }}>⏱ {s.duration_minutes} Min</div>
                  </div>
                  <div>
                    <div style={{ fontSize:18, fontWeight:700, color:accent }}>{fmt(s.price)}</div>
                    <div style={{ width:32, height:32, borderRadius:'50%', background:accent, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:18, marginLeft:'auto', marginTop:8 }}>→</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Step 2: Mitarbeiter */}
        {step === 2 && (
          <div>
            <button onClick={() => setStep(1)} style={{ background:'none', border:'none', color:accent, cursor:'pointer', fontSize:14, marginBottom:16, fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <h2 style={{ fontSize:18, fontWeight:700, marginBottom:16 }}>Mitarbeiter wählen</h2>
            <div onClick={() => { setSelected(p=>({...p,staff:null})); setStep(3) }}
              style={{ background:'#fff', borderRadius:14, padding:16, marginBottom:12, cursor:'pointer', border:`2px solid ${!selected.staff?accent:'transparent'}`, boxShadow:'0 1px 4px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize:15, fontWeight:600 }}>Egal — nächsten verfügbaren</div>
              <div style={{ fontSize:13, color:'#888', marginTop:2 }}>Automatische Zuweisung</div>
            </div>
            {staff.map(m => (
              <div key={m.id} onClick={() => { setSelected(p=>({...p,staff:m})); setStep(3) }}
                style={{ background:'#fff', borderRadius:14, padding:16, marginBottom:12, cursor:'pointer', display:'flex', gap:14, alignItems:'center', border:`2px solid ${selected.staff?.id===m.id?accent:'transparent'}`, boxShadow:'0 1px 4px rgba(0,0,0,0.06)' }}>
                <div style={{ width:48, height:48, borderRadius:'50%', background:`${accent}22`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>{m.avatar_url ? <img src={m.avatar_url} style={{ width:'100%', height:'100%', borderRadius:'50%', objectFit:'cover' }} /> : '👤'}</div>
                <div>
                  <div style={{ fontSize:15, fontWeight:700 }}>{m.name}</div>
                  {m.bio && <div style={{ fontSize:13, color:'#6b6560' }}>{m.bio}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Step 3: Datum & Uhrzeit */}
        {step === 3 && (
          <div>
            <button onClick={() => setStep(2)} style={{ background:'none', border:'none', color:accent, cursor:'pointer', fontSize:14, marginBottom:16, fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <h2 style={{ fontSize:18, fontWeight:700, marginBottom:16 }}>Datum & Uhrzeit</h2>
            <div style={{ background:'#fff', borderRadius:14, padding:16, marginBottom:16, boxShadow:'0 1px 4px rgba(0,0,0,0.06)' }}>
              <label style={{ fontSize:13, color:'#6b6560', marginBottom:6, display:'block' }}>Datum wählen</label>
              <input type="date" value={selected.date} min={new Date().toISOString().split('T')[0]}
                onChange={e => loadSlots(e.target.value)}
                style={{ width:'100%', border:'1.5px solid rgba(0,0,0,0.1)', borderRadius:10, padding:'12px', fontSize:14, fontFamily:'DM Sans,sans-serif', outline:'none' }} />
            </div>
            {selected.slots.length > 0 && (
              <div>
                <div style={{ fontSize:14, fontWeight:600, marginBottom:10 }}>Verfügbare Zeiten</div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:8 }}>
                  {selected.slots.map(slot => {
                    const time = new Date(slot).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' })
                    return (
                      <button key={slot} onClick={() => setSelected(p=>({...p, time: new Date(slot).toTimeString().slice(0,5)}))}
                        style={{ padding:'10px 4px', borderRadius:10, border:`1.5px solid ${selected.time===new Date(slot).toTimeString().slice(0,5)?accent:'rgba(0,0,0,0.1)'}`, background:selected.time===new Date(slot).toTimeString().slice(0,5)?accent:'#fff', color:selected.time===new Date(slot).toTimeString().slice(0,5)?'#fff':'#18160f', fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                        {time}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {selected.date && selected.slots.length === 0 && <div style={{ textAlign:'center', padding:24, color:'#888' }}>Keine freien Termine an diesem Tag</div>}
            {selected.date && selected.time && (
              <button onClick={() => setStep(4)} style={{ width:'100%', background:accent, color:'#fff', border:'none', borderRadius:13, padding:'14px', fontSize:15, fontWeight:700, fontFamily:'DM Sans,sans-serif', cursor:'pointer', marginTop:20 }}>
                Weiter →
              </button>
            )}
          </div>
        )}

        {/* Step 4: Kontakt */}
        {step === 4 && (
          <div>
            <button onClick={() => setStep(3)} style={{ background:'none', border:'none', color:accent, cursor:'pointer', fontSize:14, marginBottom:16, fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <h2 style={{ fontSize:18, fontWeight:700, marginBottom:16 }}>Deine Angaben</h2>
            {/* Zusammenfassung */}
            <div style={{ background:`${accent}12`, border:`1px solid ${accent}33`, borderRadius:14, padding:14, marginBottom:20 }}>
              <div style={{ fontSize:14, fontWeight:600, color:accent, marginBottom:6 }}>Zusammenfassung</div>
              <div style={{ fontSize:13, color:'#18160f' }}>📋 {selected.service?.name}</div>
              <div style={{ fontSize:13, color:'#6b6560' }}>📅 {selected.date} · {selected.time} Uhr</div>
              {selected.staff && <div style={{ fontSize:13, color:'#6b6560' }}>👤 {selected.staff.name}</div>}
              <div style={{ fontSize:14, fontWeight:700, color:accent, marginTop:6 }}>{fmt(selected.service?.price)}</div>
            </div>
            {[['name','Name *','Max Mustermann','text'],['email','E-Mail *','max@gmail.com','email'],['phone','Telefon','0711 123456','tel']].map(([k,l,p,t]) => (
              <div key={k} style={{ marginBottom:14 }}>
                <div style={{ fontSize:12, color:'#6b6560', marginBottom:5 }}>{l}</div>
                <input type={t} value={form[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p}
                  style={{ width:'100%', background:'#fff', border:'1.5px solid rgba(0,0,0,0.1)', borderRadius:12, padding:'11px 14px', fontSize:13, fontFamily:'DM Sans,sans-serif', outline:'none' }} />
              </div>
            ))}
            <div style={{ marginBottom:20 }}>
              <div style={{ fontSize:12, color:'#6b6560', marginBottom:5 }}>Anmerkung (optional)</div>
              <textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} placeholder="Besondere Wünsche..."
                style={{ width:'100%', background:'#fff', border:'1.5px solid rgba(0,0,0,0.1)', borderRadius:12, padding:'11px 14px', fontSize:13, fontFamily:'DM Sans,sans-serif', resize:'none', outline:'none', minHeight:70 }} />
            </div>
            <button onClick={handleBook} disabled={saving}
              style={{ width:'100%', background:saving?'#d0ccc8':accent, color:'#fff', border:'none', borderRadius:13, padding:'15px', fontSize:15, fontWeight:700, fontFamily:'DM Sans,sans-serif', cursor:'pointer' }}>
              {saving ? 'Wird gebucht…' : '✓ Termin jetzt buchen'}
            </button>
          </div>
        )}

        {/* Step 5: Bestätigung */}
        {step === 5 && (
          <div style={{ textAlign:'center', paddingTop:40 }}>
            <div style={{ fontSize:72, marginBottom:20 }}>✅</div>
            <h2 style={{ fontSize:24, fontWeight:800, marginBottom:8 }}>Termin bestätigt!</h2>
            <div style={{ background:`${accent}12`, border:`1px solid ${accent}33`, borderRadius:16, padding:20, marginBottom:24, textAlign:'left' }}>
              <div style={{ fontSize:14, fontWeight:700, color:accent, marginBottom:10 }}>Dein Termin</div>
              <div style={{ fontSize:14, color:'#18160f', marginBottom:4 }}>📋 {selected.service?.name}</div>
              <div style={{ fontSize:14, color:'#6b6560', marginBottom:4 }}>📅 {selected.date && new Date(`${selected.date}T12:00`).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long' })} · {selected.time} Uhr</div>
              {selected.staff && <div style={{ fontSize:14, color:'#6b6560', marginBottom:4 }}>👤 {selected.staff.name}</div>}
              {selected.service?.price && <div style={{ fontSize:15, fontWeight:700, color:accent, marginTop:8 }}>€ {selected.service.price.toFixed(2)}</div>}
            </div>
            <p style={{ fontSize:14, color:'#6b6560', marginBottom:24 }}>
              Bestätigung wurde an <strong>{form.email}</strong> gesendet
            </p>
            <button onClick={() => { setStep(1); setSelected({ service:null, staff:null, date:'', time:'', slots:[] }); setForm({ name:'', email:'', phone:'', notes:'' }) }}
              style={{ background:accent, color:'#fff', border:'none', borderRadius:13, padding:'14px 32px', fontSize:15, fontWeight:700, fontFamily:'DM Sans,sans-serif', cursor:'pointer', display:'block', width:'100%', marginBottom:12 }}>
              Weiteren Termin buchen
            </button>
            <div style={{ fontSize:12, color:'#b0aaa3', lineHeight:1.6 }}>
              Um deinen Termin zu stornieren, antworte auf die Bestätigungs-E-Mail<br />oder rufe uns direkt an.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
