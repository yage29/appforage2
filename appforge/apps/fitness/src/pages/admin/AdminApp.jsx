import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getFitnessClasses, getMemberships } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
const AC = '#6d28d9'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`
export default function FitnessAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('classes')
  const [classes, setClasses] = useState([])
  const [members, setMembers] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  useEffect(() => { if(tenant?.id) load() }, [tenant?.id])
  const load = async () => { const [c,m] = await Promise.all([getFitnessClasses(tenant.id,false),getMemberships(tenant.id)]); setClasses(c); setMembers(m) }
  const saveClass = async () => {
    if (!form.name||!form.starts_at) { toast.error('Name und Startzeit erforderlich'); return }
    setSaving(true)
    try {
      const data = { tenant_id:tenant.id, name:form.name, description:form.description||null, instructor:form.instructor||null, duration_minutes:parseInt(form.duration_minutes)||60, max_participants:form.max_participants?parseInt(form.max_participants):null, price:form.price?parseFloat(form.price):null, color:form.color||'#6d28d9', starts_at:new Date(form.starts_at).toISOString() }
      if (modal.class) await supabase.from('fitness_classes').update(data).eq('id', modal.class.id)
      else await supabase.from('fitness_classes').insert(data)
      await load(); setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }
  const cancelClass = async (id) => { if(!confirm('Kurs absagen?')) return; await supabase.from('fitness_classes').update({ is_cancelled:true }).eq('id',id); await load(); toast.success('Kurs abgesagt') }
  const addMember = async () => {
    const email = prompt('E-Mail des Mitglieds:'); const name = prompt('Name:'); const plan = prompt('Plan (z.B. Monatsmitglied):')
    if (!email||!name||!plan) return
    await supabase.from('memberships').insert({ tenant_id:tenant.id, customer_email:email, customer_name:name, plan, status:'active' })
    await load(); toast.success('Mitglied hinzugefügt')
  }
  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a0f',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontFamily:'DM Sans,sans-serif' }}>Laden…</div>
  const inp = { width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }
  return (
    <div style={{ display:'flex',minHeight:'100vh',background:'#0a0a0f',fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200,background:'#111118',borderRight:'1px solid rgba(255,255,255,0.07)',display:'flex',flexDirection:'column',position:'fixed',top:0,bottom:0 }}>
        <div style={{ padding:'18px 14px',borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url&&<img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Fitness Admin</div>
        </div>
        <nav style={{ flex:1,padding:'10px 8px' }}>
          {[['classes','💪','Kurse'],['members','👥','Mitglieder'],['stats','📊','Statistik']].map(([k,i,l])=>(
            <div key={k} onClick={()=>setTab(k)} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===k?`${AC}15`:'transparent',border:`1px solid ${tab===k?`${AC}33`:'transparent'}` }}>
              <span>{i}</span><span style={{ fontSize:13,fontWeight:tab===k?600:400,color:tab===k?AC:'#9b9690' }}>{l}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px',borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>
      <div style={{ flex:1,marginLeft:200,padding:'24px 28px' }}>
        {tab==='classes'&&(
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Kurse ({classes.length})</h1>

          <QRCodeSection tenant={tenant} />
                        <button onClick={()=>{setForm({color:'#6d28d9',duration_minutes:60});setModal({class:null})}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Kurs erstellen</button>
            </div>
            {classes.map(c=>(
              <div key={c.id} style={{ background:'#111118',border:`1px solid ${c.is_cancelled?'rgba(240,64,64,0.2)':'rgba(255,255,255,0.07)'}`,borderRadius:14,padding:18,marginBottom:12,display:'flex',gap:14,alignItems:'center' }}>
                <div style={{ width:46,height:46,borderRadius:12,background:`${c.color||AC}22`,border:`2px solid ${c.color||AC}44`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,flexShrink:0 }}>💪</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:15,fontWeight:600,color:c.is_cancelled?'#5c5955':'#f0ede8',marginBottom:2,textDecorationLine:c.is_cancelled?'line-through':'none' }}>{c.name}</div>
                  <div style={{ fontSize:13,color:'#5c5955' }}>📅 {new Date(c.starts_at).toLocaleDateString('de',{weekday:'short',day:'2-digit',month:'short'})} · {new Date(c.starts_at).toLocaleTimeString('de',{hour:'2-digit',minute:'2-digit'})} Uhr · {c.duration_minutes} Min</div>
                  {c.instructor&&<div style={{ fontSize:12,color:'#5c5955',marginTop:2 }}>👤 {c.instructor}</div>}
                </div>
                <div style={{ textAlign:'right',flexShrink:0 }}>
                  {c.price&&<div style={{ fontSize:14,fontWeight:700,color:AC,marginBottom:4 }}>{fmt(c.price)}</div>}
                  {c.max_participants&&<div style={{ fontSize:12,color:'#5c5955',marginBottom:6 }}>{c.current_participants||0}/{c.max_participants}</div>}
                  {!c.is_cancelled&&<div style={{ display:'flex',gap:6 }}>
                    <button onClick={()=>{setForm({...c,starts_at:c.starts_at.slice(0,16)});setModal({class:c})}} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:7,padding:'5px 8px',fontSize:11,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>✏️</button>
                    <button onClick={()=>cancelClass(c.id)} style={{ background:'rgba(240,64,64,0.1)',border:'1px solid rgba(240,64,64,0.2)',borderRadius:7,padding:'5px 8px',fontSize:11,color:'#f04040',cursor:'pointer' }}>Absagen</button>
                  </div>}
                  {c.is_cancelled&&<span style={{ fontSize:11,color:'#f04040',fontWeight:600 }}>Abgesagt</span>}
                </div>
              </div>
            ))}
            {classes.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Kurse. Erstelle deinen ersten Kurs!</div>}
          </div>
        )}
        {tab==='members'&&(
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Mitglieder ({members.length})</h1>
              <button onClick={addMember} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Mitglied</button>
            </div>
            {members.map(m=>(
              <div key={m.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:16,marginBottom:10,display:'flex',alignItems:'center',gap:12 }}>
                <div style={{ width:40,height:40,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,fontWeight:700,color:AC,flexShrink:0 }}>{(m.customer_name||'?')[0]}</div>
                <div style={{ flex:1 }}><div style={{ fontSize:14,fontWeight:500,color:'#f0ede8' }}>{m.customer_name}</div><div style={{ fontSize:12,color:'#5c5955' }}>{m.customer_email} · {m.plan}</div></div>
                <span style={{ background:'rgba(62,207,142,0.12)',color:'#3ecf8e',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{m.status}</span>
                {m.price&&<span style={{ fontSize:13,fontWeight:600,color:AC }}>{fmt(m.price)}/Mo</span>}
              </div>
            ))}
            {members.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Mitglieder</div>}
          </div>
        )}
        {tab==='stats'&&(
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>Statistik</h1>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12 }}>
              {[['💪','Kurse',classes.length],['✅','Aktive Kurse',classes.filter(c=>!c.is_cancelled&&new Date(c.starts_at)>new Date()).length],['👥','Mitglieder',members.length],['💰','Abo-Umsatz',fmt(members.reduce((s,m)=>s+(m.price||0),0))+'/Mo']].map(([i,l,v])=>(
                <div key={l} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:20,textAlign:'center' }}>
                  <div style={{ fontSize:28,marginBottom:8 }}>{i}</div><div style={{ fontSize:20,fontWeight:700,color:'#f0ede8',marginBottom:4 }}>{v}</div><div style={{ fontSize:11,color:'#5c5955' }}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {modal&&(
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:440,maxWidth:'95vw',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:18 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>{modal.class?'Kurs bearbeiten':'Kurs erstellen'}</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Yoga Flow'],['instructor','Trainer','Max Mustermann'],['starts_at','Start *','','datetime-local'],['duration_minutes','Dauer (Min)','60'],['max_participants','Max. Teilnehmer','20'],['price','Preis €','15']].map(([k,l,p,t='text'])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><input type={t} value={form[k]||''} onChange={e=>setForm(prev=>({...prev,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end',marginTop:16 }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveClass} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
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
