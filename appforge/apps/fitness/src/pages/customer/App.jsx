import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getFitnessClasses, bookClass, getMemberships } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => n ? `€ ${Number(n).toFixed(2)}` : 'Inklusive'

export default function FitnessApp() {
  const { tenant, loading } = useTenant()
  const [classes, setClasses] = useState([])
  const [tab, setTab] = useState('classes')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name:'', email:'' })
  const [booking, setBooking] = useState(false)
  const [myEmail, setMyEmail] = useState(localStorage.getItem('fitness_email') || '')
  const [myBookings, setMyBookings] = useState([])
  const [memberships, setMemberships] = useState([])
  const [waitlistForm, setWaitlistForm] = useState({ name:'', email:'' })
  const ac = tenant?.primary_color || '#7c3aed'

  useEffect(() => {
    if (!tenant?.id) return
    getFitnessClasses(tenant.id, true).then(setClasses)
    if (myEmail) loadMyBookings(myEmail)
  }, [tenant?.id])

  const loadMyBookings = async (email) => {
    const { data } = await supabase.from('class_bookings')
      .select('*, fitness_classes(name,starts_at,duration_minutes,instructor,color)')
      .eq('customer_email', email)
      .eq('tenant_id', tenant.id)
      .order('created_at', { ascending: false })
    setMyBookings(data || [])
  }

  const handleBook = async () => {
    if (!form.name || !form.email.includes('@')) { toast.error('Name und E-Mail eingeben'); return }
    setBooking(true)
    try {
      // Prüfe ob Kapazität frei
      const cls = modal
      if (cls.max_participants) {
        const { count } = await supabase.from('class_bookings').select('*', { count: 'exact', head: true })
          .eq('class_id', cls.id).eq('status', 'confirmed')
        if (count >= cls.max_participants) {
          toast.error('Kurs ist voll — du wirst auf die Warteliste gesetzt')
          await supabase.from('class_bookings').insert({ tenant_id: tenant.id, class_id: cls.id, customer_name: form.name, customer_email: form.email, status: 'waitlist' })
          toast.success('Du bist auf der Warteliste ✅')
          setModal(null)
          setBooking(false)
          return
        }
      }
      await bookClass({ tenant_id: tenant.id, class_id: cls.id, customer_name: form.name.trim(), customer_email: form.email.trim().toLowerCase(), status: 'confirmed' })
      // Teilnehmeranzahl erhöhen
      await supabase.from('fitness_classes').update({ current_participants: (cls.current_participants || 0) + 1 }).eq('id', cls.id)
      setClasses(p => p.map(c => c.id === cls.id ? { ...c, current_participants: (c.current_participants||0)+1 } : c))
      localStorage.setItem('fitness_email', form.email)
      setMyEmail(form.email)
      await loadMyBookings(form.email)

      // E-Mail Bestätigung
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            template_name: 'fitness_booking',
            recipient_email: form.email.trim().toLowerCase(),
            tenant_id: tenant.id,
            variables: {
              name: form.name.trim(),
              class_name: modal.name || '',
              date: modal.starts_at ? new Date(modal.starts_at).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long' }) : '',
              time: modal.starts_at ? new Date(modal.starts_at).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' }) + ' Uhr' : '',
              instructor: modal.instructor || 'Trainer',
              duration: String(modal.duration_minutes || 60),
              business_name: tenant.name || '',
            }
          })
        })
      } catch {}

      toast.success('Kurs gebucht! ✅')
      setModal(null)
    } catch (e) {
      if (e.message?.includes('unique')) toast.error('Du bist bereits für diesen Kurs angemeldet')
      else toast.error(e.message)
    }
    setBooking(false)
  }

  const cancelBooking = async (bookingId, classId) => {
    if (!confirm('Buchung stornieren?')) return
    await supabase.from('class_bookings').update({ status: 'cancelled' }).eq('id', bookingId)
    await supabase.from('fitness_classes').update({ current_participants: supabase.rpc('decrement') }).eq('id', classId).catch(() => {})
    await loadMyBookings(myEmail)
    toast.success('Buchung storniert')
  }

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#0a0a0f' }}>
      <div style={{ width:28, height:28, border:`3px solid ${ac}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  const DAYS = ['So','Mo','Di','Mi','Do','Fr','Sa']

  // Kurse nach Tag gruppieren
  const grouped = {}
  classes.forEach(c => {
    const d = new Date(c.starts_at).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long' })
    if (!grouped[d]) grouped[d] = []
    grouped[d].push(c)
  })

  return (
    <div style={{ maxWidth:430, margin:'0 auto', minHeight:'100vh', background:'#0a0a0f', color:'#f0ede8', fontFamily:'DM Sans,sans-serif' }}>
      <Toaster position="bottom-center" />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes up{from{transform:translateY(12px);opacity:0}to{transform:translateY(0);opacity:1}}`}</style>

      {/* Header */}
      <div style={{ padding:'24px 20px 20px', background:`linear-gradient(180deg, ${ac}15 0%, transparent 100%)`, borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
          {tenant?.logo_url ? <img src={tenant.logo_url} style={{ width:48, height:48, borderRadius:12, objectFit:'cover' }} /> : <div style={{ width:48, height:48, borderRadius:12, background:`${ac}22`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22 }}>💪</div>}
          <div><h1 style={{ fontSize:20, fontWeight:800, margin:0, letterSpacing:'-0.02em' }}>{tenant?.name}</h1><p style={{ fontSize:13, color:'rgba(255,255,255,0.4)', margin:0, marginTop:2 }}>Kurse & Mitgliedschaft</p></div>
        </div>
        {/* Nav */}
        <div style={{ display:'flex', gap:8 }}>
          {[['classes','💪 Kurse'],['mybookings','📋 Meine Buchungen']].map(([k,l]) => (
            <button key={k} onClick={() => { setTab(k); if(k==='mybookings'&&myEmail) loadMyBookings(myEmail) }}
              style={{ flex:1, padding:'9px', borderRadius:10, border:`1px solid ${tab===k?ac:'rgba(255,255,255,0.1)'}`, background:tab===k?`${ac}22`:'transparent', color:tab===k?ac:'rgba(255,255,255,0.5)', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* KURSE */}
      {tab === 'classes' && (
        <div style={{ padding:'16px 16px 40px' }}>
          {Object.keys(grouped).length === 0 ? (
            <div style={{ textAlign:'center', paddingTop:60 }}>
              <div style={{ fontSize:56, marginBottom:16 }}>📅</div>
              <div style={{ fontSize:16, fontWeight:600, marginBottom:8 }}>Keine Kurse geplant</div>
              <div style={{ fontSize:14, color:'rgba(255,255,255,0.3)' }}>Schau später nochmal vorbei.</div>
            </div>
          ) : Object.entries(grouped).map(([day, dayclasses]) => (
            <div key={day}>
              <div style={{ fontSize:12, fontWeight:700, color:'rgba(255,255,255,0.4)', textTransform:'uppercase', letterSpacing:'0.08em', margin:'20px 0 10px' }}>{day}</div>
              {dayclasses.map(cls => {
                const isFull = cls.max_participants && cls.current_participants >= cls.max_participants
                const spotsLeft = cls.max_participants ? cls.max_participants - (cls.current_participants||0) : null
                return (
                  <div key={cls.id} style={{ background:'rgba(255,255,255,0.04)', border:`1px solid ${isFull?'rgba(240,64,64,0.2)':`${cls.color||ac}33`}`, borderRadius:16, padding:18, marginBottom:12, animation:'up 0.3s ease' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                          <div style={{ width:10, height:10, borderRadius:'50%', background:cls.color||ac }} />
                          <span style={{ fontSize:16, fontWeight:700 }}>{cls.name}</span>
                        </div>
                        {cls.instructor && <div style={{ fontSize:13, color:'rgba(255,255,255,0.4)', marginBottom:4 }}>👤 {cls.instructor}</div>}
                        <div style={{ fontSize:12, color:'rgba(255,255,255,0.35)' }}>
                          🕐 {new Date(cls.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr · {cls.duration_minutes} Min
                        </div>
                      </div>
                      <div style={{ textAlign:'right', flexShrink:0 }}>
                        {cls.price && <div style={{ fontSize:15, fontWeight:700, color:cls.color||ac, marginBottom:4 }}>{fmt(cls.price)}</div>}
                        {cls.max_participants && (
                          <div style={{ fontSize:11, color:isFull?'#f04040':spotsLeft<=3?'#f0a500':'rgba(255,255,255,0.35)' }}>
                            {isFull ? '🔴 Voll' : spotsLeft <= 3 ? `⚠️ ${spotsLeft} Plätze` : `✅ ${spotsLeft} frei`}
                          </div>
                        )}
                      </div>
                    </div>
                    {cls.description && <div style={{ fontSize:13, color:'rgba(255,255,255,0.45)', lineHeight:1.5, marginBottom:12 }}>{cls.description}</div>}
                    <button onClick={() => { setModal(cls); setForm({ name:'', email:myEmail }) }}
                      style={{ width:'100%', background:isFull?'rgba(255,255,255,0.06)':cls.color||ac, color:isFull?'rgba(255,255,255,0.4)':'#fff', border:'none', borderRadius:12, padding:'12px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                      {isFull ? 'Auf Warteliste setzen' : 'Jetzt buchen'}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      {/* MEINE BUCHUNGEN */}
      {tab === 'mybookings' && (
        <div style={{ padding:'16px 16px 40px' }}>
          {!myEmail ? (
            <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:24 }}>
              <div style={{ fontSize:14, fontWeight:600, marginBottom:14 }}>Deine Buchungen abrufen</div>
              <input type="email" value={waitlistForm.email} onChange={e=>setWaitlistForm(p=>({...p,email:e.target.value}))} placeholder="deine@email.de" onKeyDown={e => e.key==='Enter' && (setMyEmail(waitlistForm.email), localStorage.setItem('fitness_email',waitlistForm.email), loadMyBookings(waitlistForm.email))}
                style={{ width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:10, padding:'12px 14px', fontSize:14, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none', marginBottom:12 }} />
              <button onClick={() => { setMyEmail(waitlistForm.email); localStorage.setItem('fitness_email',waitlistForm.email); loadMyBookings(waitlistForm.email) }}
                style={{ width:'100%', background:ac, color:'#fff', border:'none', borderRadius:10, padding:'12px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                Buchungen laden →
              </button>
            </div>
          ) : (
            <>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginBottom:16 }}>{myBookings.length} Buchung{myBookings.length!==1?'en':''} für {myEmail}</div>
              {myBookings.length === 0 ? (
                <div style={{ textAlign:'center', paddingTop:40 }}>
                  <div style={{ fontSize:48, marginBottom:14 }}>📋</div>
                  <div style={{ fontSize:14, color:'rgba(255,255,255,0.3)' }}>Noch keine Kursbuchungen</div>
                </div>
              ) : myBookings.map(b => (
                <div key={b.id} style={{ background:'rgba(255,255,255,0.04)', border:`1px solid ${b.status==='confirmed'?`${b.fitness_classes?.color||ac}33`:b.status==='waitlist'?'rgba(240,165,0,0.2)':'rgba(255,255,255,0.07)'}`, borderRadius:16, padding:18, marginBottom:12 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                    <div>
                      <div style={{ fontSize:15, fontWeight:700, marginBottom:4 }}>{b.fitness_classes?.name}</div>
                      {b.fitness_classes?.starts_at && <div style={{ fontSize:13, color:'rgba(255,255,255,0.4)', marginBottom:2 }}>📅 {new Date(b.fitness_classes.starts_at).toLocaleDateString('de',{weekday:'short',day:'2-digit',month:'short'})} · {new Date(b.fitness_classes.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr</div>}
                      {b.fitness_classes?.instructor && <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)' }}>👤 {b.fitness_classes.instructor}</div>}
                    </div>
                    <span style={{ background:b.status==='confirmed'?'rgba(62,207,142,0.12)':b.status==='waitlist'?'rgba(240,165,0,0.12)':'rgba(240,64,64,0.12)', color:b.status==='confirmed'?'#3ecf8e':b.status==='waitlist'?'#f0a500':'#f04040', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:6 }}>
                      {b.status==='confirmed'?'✅ Gebucht':b.status==='waitlist'?'⏳ Warteliste':'❌ Storniert'}
                    </span>
                  </div>
                  {b.status==='confirmed' && new Date(b.fitness_classes?.starts_at) > new Date() && (
                    <button onClick={()=>cancelBooking(b.id,b.class_id)} style={{ width:'100%', marginTop:12, background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.2)', borderRadius:10, padding:'10px', fontSize:13, color:'#f04040', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                      Stornieren
                    </button>
                  )}
                </div>
              ))}
              <button onClick={()=>{setMyEmail('');localStorage.removeItem('fitness_email');setMyBookings([])}} style={{ width:'100%', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:10, padding:'10px', fontSize:13, color:'rgba(255,255,255,0.3)', cursor:'pointer', fontFamily:'DM Sans,sans-serif', marginTop:8 }}>Andere E-Mail verwenden</button>
            </>
          )}
        </div>
      )}

      {/* Buchungs-Modal */}
      {modal && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:200, display:'flex', alignItems:'flex-end' }}>
          <div style={{ background:'#111118', borderRadius:'18px 18px 0 0', width:'100%', padding:28 }}>
            <div style={{ fontSize:18, fontWeight:800, marginBottom:4 }}>{modal.name}</div>
            <div style={{ fontSize:13, color:'rgba(255,255,255,0.4)', marginBottom:20 }}>📅 {new Date(modal.starts_at).toLocaleDateString('de',{weekday:'long',day:'2-digit',month:'long'})} · {new Date(modal.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr · {modal.duration_minutes} Min</div>
            {modal.max_participants && modal.current_participants >= modal.max_participants && (
              <div style={{ background:'rgba(240,165,0,0.1)', border:'1px solid rgba(240,165,0,0.25)', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#f0a500', marginBottom:16 }}>
                ⚠️ Kurs ist voll — du wirst auf die Warteliste gesetzt und benachrichtigt falls ein Platz frei wird.
              </div>
            )}
            {[['name','Dein Name','Max Mustermann','text'],['email','E-Mail','max@gmail.com','email']].map(([k,l,p,t]) => (
              <div key={k} style={{ marginBottom:14 }}>
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:6 }}>{l} *</div>
                <input type={t} value={form[k]} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p}
                  style={{ width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:10, padding:'12px 14px', fontSize:14, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }} />
              </div>
            ))}
            {modal.price && <div style={{ background:`${ac}15`, border:`1px solid ${ac}33`, borderRadius:10, padding:'10px 14px', fontSize:14, fontWeight:700, color:ac, marginBottom:16 }}>{fmt(modal.price)} — bitte vor Ort bezahlen</div>}
            <button onClick={handleBook} disabled={booking} style={{ width:'100%', background:booking?'rgba(124,58,237,0.4)':modal.max_participants&&modal.current_participants>=modal.max_participants?'#f0a500':ac, color:'#000', border:'none', borderRadius:14, padding:'16px', fontSize:16, fontWeight:800, cursor:'pointer', fontFamily:'DM Sans,sans-serif', marginBottom:10 }}>
              {booking ? 'Wird gebucht…' : modal.max_participants&&modal.current_participants>=modal.max_participants ? '⏳ Auf Warteliste' : '✅ Kurs buchen'}
            </button>
            <button onClick={()=>setModal(null)} style={{ width:'100%', background:'none', border:'none', color:'rgba(255,255,255,0.3)', fontSize:14, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
          </div>
        </div>
      )}
    </div>
  )
}
