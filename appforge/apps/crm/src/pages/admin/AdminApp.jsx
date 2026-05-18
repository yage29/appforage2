import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { supabase } from '../../lib/supabase'
import { signOut, getCustomers, createCustomer, updateCustomer, deleteCustomer, getActivities, createActivity, getCampaigns, createCampaign, getCRMStats } from '../../lib/supabase'
import toast from 'react-hot-toast'

const AC = '#7c3aed'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`
const fmtDate = d => d ? new Date(d).toLocaleDateString('de', { day:'2-digit', month:'short', year:'numeric' }) : '–'
const STATUS_COLOR = { active:'#3ecf8e', inactive:'#9b9690', vip:'#f0a500', blocked:'#f04040' }
const ACTIVITY_ICON = { visit:'👋', purchase:'💰', call:'📞', email:'📧', note:'📝', birthday:'🎂', complaint:'😤', compliment:'⭐' }

export default function CRMAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('customers')
  const [customers, setCustomers] = useState([])
  const [activities, setActivities] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [stats, setStats] = useState({})
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [actForm, setActForm] = useState({ type:'visit', title:'', description:'', amount:'' })

  useEffect(() => { if(tenant?.id) load() }, [tenant?.id])

  const load = async () => {
    const [c, a, camp, s] = await Promise.all([
      getCustomers(tenant.id),
      getActivities(tenant.id),
      getCampaigns(tenant.id),
      getCRMStats(tenant.id),
    ])
    setCustomers(c); setActivities(a); setCampaigns(camp); setStats(s)
  }

  const loadCustomer = async () => {
    const c = await getCustomers(tenant.id, { search })
    setCustomers(c)
  }

  useEffect(() => { if(tenant?.id) loadCustomer() }, [search])

  const saveCustomer = async () => {
    if (!form.name?.trim()) { toast.error('Name erforderlich'); return }
    setSaving(true)
    try {
      const data = { tenant_id: tenant.id, name:form.name.trim(), email:form.email?.trim()||null, phone:form.phone?.trim()||null, birthday:form.birthday||null, address:form.address?.trim()||null, city:form.city?.trim()||null, notes:form.notes?.trim()||null, status:form.status||'active', tags:form.tags?form.tags.split(',').map(s=>s.trim()).filter(Boolean):[] }
      if (modal?.customer) { await updateCustomer(modal.customer.id, data); setCustomers(p=>p.map(c=>c.id===modal.customer.id?{...c,...data}:c)); if(selected?.id===modal.customer.id) setSelected(p=>({...p,...data})) }
      else { const created = await createCustomer(data); setCustomers(p=>[created,...p]) }
      setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const addActivity = async () => {
    if (!actForm.title || !selected) { toast.error('Titel erforderlich'); return }
    setSaving(true)
    try {
      const act = await createActivity({ tenant_id:tenant.id, customer_id:selected.id, type:actForm.type, title:actForm.title, description:actForm.description||null, amount:actForm.amount?parseFloat(actForm.amount):null })
      setActivities(p => [act,...p])
      setActForm({ type:'visit', title:'', description:'', amount:'' })
      toast.success('Aktivität gespeichert')
      if (actForm.type === 'purchase' && actForm.amount) {
        await updateCustomer(selected.id, { total_spent: (selected.total_spent||0) + parseFloat(actForm.amount), last_visit: new Date().toISOString() })
        setSelected(p => ({...p, total_spent:(p.total_spent||0)+parseFloat(actForm.amount)}))
      }
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const saveCampaign = async () => {
    if (!form.name||!form.message) { toast.error('Name und Nachricht erforderlich'); return }
    setSaving(true)
    try {
      const camp = await createCampaign({ tenant_id:tenant.id, name:form.name, type:form.type||'email', subject:form.subject||null, message:form.message, target_segment:form.target_segment||'all', status:'draft' })
      setCampaigns(p=>[camp,...p]); setModal(null); toast.success('Kampagne gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const sendCampaign = async (campaign) => {
    if (!confirm(`Kampagne "${campaign.name}" jetzt senden? Das kann nicht rückgängig gemacht werden.`)) return
    setSaving(true)
    try {
      // Empfänger laden basierend auf Segment
      let query = supabase.from('crm_customers').select('email, name').eq('tenant_id', tenant.id)
      if (campaign.target_segment === 'active') query = query.eq('status', 'active')
      if (campaign.target_segment === 'vip') query = query.eq('status', 'vip')
      if (campaign.target_segment === 'inactive') query = query.eq('status', 'inactive')
      const { data: recipients } = await query
      if (!recipients?.length) { toast.error('Keine Empfänger für dieses Segment'); setSaving(false); return }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
      let sent = 0, failed = 0

      // Alle Empfänger benachrichtigen (über Notification Engine)
      for (const r of recipients) {
        const res = await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            template_name: 'campaign',
            recipient_email: r.email,
            tenant_id: tenant.id,
            variables: {
              name: r.name || r.email,
              subject: campaign.subject || campaign.name,
              message: campaign.message,
              business_name: tenant.name,
            }
          })
        })
        const result = await res.json()
        if (result.success) sent++; else failed++
      }

      // Status aktualisieren
      await supabase.from('crm_campaigns').update({
        status: 'sent', sent_at: new Date().toISOString(), recipients_count: sent
      }).eq('id', campaign.id)
      setCampaigns(p => p.map(c => c.id===campaign.id ? {...c, status:'sent', recipients_count:sent} : c))
      toast.success(`✅ ${sent} E-Mails gesendet${failed>0?' ('+failed+' fehlgeschlagen)':''}`)
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const del = async (id) => {
    if (!confirm('Kunden löschen?')) return
    await deleteCustomer(id); setCustomers(p=>p.filter(c=>c.id!==id)); setSelected(null); toast.success('Gelöscht')
  }

  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a0f',display:'flex',alignItems:'center',justifyContent:'center',color:'#f0ede8',fontFamily:'DM Sans,sans-serif' }}>Laden…</div>

  const inp = { width:'100%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:9, padding:'9px 12px', fontSize:13, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }

  const TABS = [['customers','👥','Kunden'],['activities','📋','Aktivitäten'],['campaigns','📢','Kampagnen'],['stats','📊','Statistik']]

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#0a0a0f', fontFamily:'DM Sans,sans-serif' }}>
      {/* Sidebar */}
      <div style={{ width:210, background:'#111118', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0, zIndex:50 }}>
        <div style={{ padding:'18px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url && <img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>CRM & Kunden</div>
        </div>
        <nav style={{ flex:1,padding:'10px 8px' }}>
          {TABS.map(([k,i,l]) => (
            <div key={k} onClick={()=>{setTab(k);setSelected(null)}} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===k?`${AC}15`:'transparent',border:`1px solid ${tab===k?`${AC}33`:'transparent'}` }}>
              <span>{i}</span><span style={{ fontSize:13,fontWeight:tab===k?600:400,color:tab===k?AC:'#9b9690' }}>{l}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px',borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex:1,marginLeft:210,padding:'24px 28px',color:'#f0ede8' }}>

        {/* KUNDEN */}
        {tab==='customers' && !selected && (
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,letterSpacing:'-0.02em' }}>Kunden ({customers.length})</h1>
              <button onClick={()=>{setForm({status:'active'});setModal({customer:null})}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Kunden anlegen</button>
            </div>
            <div style={{ position:'relative',marginBottom:16 }}>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, E-Mail oder Telefon suchen…" style={{ ...inp, paddingLeft:36 }} />
              <span style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',color:'#5c5955' }}>🔍</span>
            </div>
            {customers.length===0 ? (
              <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:48,textAlign:'center',color:'#5c5955' }}>
                <div style={{ fontSize:48,marginBottom:14 }}>👥</div>
                <div style={{ fontSize:14 }}>Noch keine Kunden. Lege deinen ersten Kunden an!</div>
              </div>
            ) : customers.map(c => (
              <div key={c.id} onClick={()=>setSelected(c)} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:'14px 18px',marginBottom:10,display:'flex',alignItems:'center',gap:14,cursor:'pointer',transition:'border-color 0.15s' }}
                onMouseEnter={e=>e.currentTarget.style.borderColor=`${AC}44`}
                onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(255,255,255,0.07)'}>
                <div style={{ width:42,height:42,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,fontWeight:700,color:AC,flexShrink:0 }}>{(c.name||'?')[0].toUpperCase()}</div>
                <div style={{ flex:1,minWidth:0 }}>
                  <div style={{ fontSize:14,fontWeight:600,marginBottom:2,display:'flex',alignItems:'center',gap:8 }}>
                    {c.name}
                    {(c.tags||[]).map(tag=><span key={tag} style={{ fontSize:10,background:`${AC}22`,color:AC,padding:'2px 7px',borderRadius:20,fontWeight:500 }}>{tag}</span>)}
                  </div>
                  <div style={{ fontSize:12,color:'#5c5955' }}>{c.email||''}{c.email&&c.phone?' · ':''}{c.phone||''}</div>
                </div>
                <div style={{ textAlign:'right',flexShrink:0 }}>
                  <div style={{ fontSize:13,fontWeight:600,color:AC,marginBottom:2 }}>{fmt(c.total_spent||0)}</div>
                  <div style={{ fontSize:11,color:'#5c5955' }}>{c.total_visits||0} Besuche</div>
                  <div style={{ fontSize:11,color:'#5c5955' }}>Letzter: {fmtDate(c.last_visit)}</div>
                </div>
                <span style={{ background:`${STATUS_COLOR[c.status]||'#5c5955'}15`,color:STATUS_COLOR[c.status]||'#5c5955',fontSize:10,fontWeight:600,padding:'3px 8px',borderRadius:6 }}>{c.status}</span>
              </div>
            ))}
          </div>
        )}

        {/* KUNDEN DETAIL */}
        {tab==='customers' && selected && (
          <div>
            <button onClick={()=>setSelected(null)} style={{ background:'none',border:'none',color:AC,cursor:'pointer',fontSize:14,marginBottom:20,fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1.5fr',gap:20,alignItems:'start' }}>
              {/* Profil */}
              <div>
                <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,padding:24,marginBottom:16 }}>
                  <div style={{ display:'flex',alignItems:'center',gap:14,marginBottom:20 }}>
                    <div style={{ width:56,height:56,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:24,fontWeight:700,color:AC,flexShrink:0 }}>{(selected.name||'?')[0]}</div>
                    <div>
                      <div style={{ fontSize:18,fontWeight:800,letterSpacing:'-0.02em' }}>{selected.name}</div>
                      <span style={{ background:`${STATUS_COLOR[selected.status]||'#5c5955'}15`,color:STATUS_COLOR[selected.status]||'#5c5955',fontSize:11,fontWeight:600,padding:'3px 8px',borderRadius:6 }}>{selected.status}</span>
                    </div>
                  </div>
                  {[['📧','E-Mail',selected.email],['📞','Telefon',selected.phone],['🎂','Geburtstag',selected.birthday?fmtDate(selected.birthday):null],['📍','Stadt',selected.city],['📝','Notizen',selected.notes]].filter(([,, v])=>v).map(([icon,label,val])=>(
                    <div key={label} style={{ display:'flex',gap:10,padding:'8px 0',borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      <span style={{ width:20 }}>{icon}</span>
                      <div><div style={{ fontSize:10,color:'#5c5955',marginBottom:1 }}>{label}</div><div style={{ fontSize:13 }}>{val}</div></div>
                    </div>
                  ))}
                  {(selected.tags||[]).length>0&&<div style={{ marginTop:12,display:'flex',gap:6,flexWrap:'wrap' }}>{selected.tags.map(t=><span key={t} style={{ background:`${AC}22`,color:AC,fontSize:11,padding:'4px 10px',borderRadius:20 }}>{t}</span>)}</div>}
                  <div style={{ display:'flex',gap:8,marginTop:16 }}>
                    <button onClick={()=>{setForm({...selected,tags:(selected.tags||[]).join(', ')});setModal({customer:selected})}} style={{ flex:1,background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'8px',fontSize:12,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>✏️ Bearbeiten</button>
                    <button onClick={()=>del(selected.id)} style={{ background:'rgba(240,64,64,0.1)',border:'1px solid rgba(240,64,64,0.2)',borderRadius:9,padding:'8px 12px',fontSize:12,color:'#f04040',cursor:'pointer' }}>🗑️</button>
                  </div>
                </div>
                {/* Stats */}
                <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10 }}>
                  {[['💰','Gesamtumsatz',fmt(selected.total_spent||0)],['👋','Besuche',selected.total_visits||0],['📅','Erstellt',fmtDate(selected.created_at)],['⏱','Letzter Besuch',fmtDate(selected.last_visit)]].map(([i,l,v])=>(
                    <div key={l} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:14,textAlign:'center' }}>
                      <div style={{ fontSize:20,marginBottom:6 }}>{i}</div>
                      <div style={{ fontSize:16,fontWeight:700 }}>{v}</div>
                      <div style={{ fontSize:10,color:'#5c5955',marginTop:2 }}>{l}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Aktivitäten */}
              <div>
                <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,padding:20,marginBottom:16 }}>
                  <div style={{ fontSize:13,fontWeight:600,marginBottom:14 }}>➕ Aktivität hinzufügen</div>
                  <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:10 }}>
                    <select value={actForm.type} onChange={e=>setActForm(p=>({...p,type:e.target.value}))} style={inp}>
                      {Object.entries(ACTIVITY_ICON).map(([k,i])=><option key={k} value={k}>{i} {k}</option>)}
                    </select>
                    {actForm.type==='purchase'&&<input type="number" value={actForm.amount} onChange={e=>setActForm(p=>({...p,amount:e.target.value}))} placeholder="Betrag €" style={inp} />}
                  </div>
                  <input value={actForm.title} onChange={e=>setActForm(p=>({...p,title:e.target.value}))} placeholder="Kurze Beschreibung *" style={{ ...inp,marginBottom:10 }} />
                  <textarea value={actForm.description} onChange={e=>setActForm(p=>({...p,description:e.target.value}))} placeholder="Details (optional)" style={{ ...inp,resize:'none',minHeight:50,marginBottom:10 }} />
                  <button onClick={addActivity} disabled={saving} style={{ width:'100%',background:AC,color:'#fff',border:'none',borderRadius:9,padding:'10px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
                </div>

                {/* Timeline */}
                <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,padding:20 }}>
                  <div style={{ fontSize:13,fontWeight:600,marginBottom:14 }}>📋 Aktivitäten</div>
                  {activities.filter(a=>a.customer_id===selected.id).length===0 ? (
                    <div style={{ textAlign:'center',padding:24,color:'#5c5955',fontSize:13 }}>Noch keine Aktivitäten</div>
                  ) : activities.filter(a=>a.customer_id===selected.id).map(a=>(
                    <div key={a.id} style={{ display:'flex',gap:12,padding:'10px 0',borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      <div style={{ width:32,height:32,borderRadius:'50%',background:`${AC}15`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,flexShrink:0 }}>{ACTIVITY_ICON[a.type]||'•'}</div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13,fontWeight:500,marginBottom:1 }}>{a.title}</div>
                        {a.description&&<div style={{ fontSize:12,color:'#5c5955',lineHeight:1.4 }}>{a.description}</div>}
                        <div style={{ fontSize:11,color:'#5c5955',marginTop:3 }}>{fmtDate(a.created_at)}{a.amount?` · ${fmt(a.amount)}`:''}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AKTIVITÄTEN */}
        {tab==='activities' && (
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,marginBottom:20,letterSpacing:'-0.02em' }}>Alle Aktivitäten</h1>
            {activities.map(a=>(
              <div key={a.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:'12px 16px',marginBottom:10,display:'flex',gap:12,alignItems:'center' }}>
                <div style={{ width:36,height:36,borderRadius:'50%',background:`${AC}15`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0 }}>{ACTIVITY_ICON[a.type]||'•'}</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13,fontWeight:500 }}>{a.title}</div>
                  <div style={{ fontSize:11,color:'#5c5955',marginTop:2 }}>{a.crm_customers?.name} · {fmtDate(a.created_at)}</div>
                </div>
                {a.amount&&<div style={{ fontSize:13,fontWeight:600,color:AC }}>{fmt(a.amount)}</div>}
              </div>
            ))}
            {activities.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Aktivitäten</div>}
          </div>
        )}

        {/* KAMPAGNEN */}
        {tab==='campaigns' && (
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,letterSpacing:'-0.02em' }}>Kampagnen ({campaigns.length})</h1>
              <button onClick={()=>{setForm({type:'email',target_segment:'all'});setModal({camp:true})}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Kampagne erstellen</button>
            </div>
            <div style={{ background:'rgba(124,58,237,0.08)',border:'1px solid rgba(124,58,237,0.2)',borderRadius:12,padding:'12px 16px',marginBottom:20,fontSize:13,color:'#a78bfa',lineHeight:1.6 }}>
              💡 Kampagnen werden über <strong>Resend</strong> versendet. Stelle sicher dass <code>RESEND_API_KEY</code> in den Supabase Secrets gesetzt ist.
            </div>
            {campaigns.map(c=>(
              <div key={c.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18,marginBottom:12 }}>
                <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:8 }}>
                  <div>
                    <div style={{ fontSize:15,fontWeight:600,marginBottom:4 }}>{c.name}</div>
                    <div style={{ fontSize:12,color:'#5c5955' }}>{c.type} · Ziel: {c.target_segment} · {fmtDate(c.created_at)}</div>
                  </div>
                  <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                    <span style={{ background:c.status==='sent'?'rgba(62,207,142,0.12)':c.status==='draft'?'rgba(255,255,255,0.06)':'rgba(240,165,0,0.12)',color:c.status==='sent'?'#3ecf8e':c.status==='draft'?'#9b9690':'#f0a500',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{c.status}</span>
                    {c.status==='draft' && <button onClick={()=>sendCampaign(c)} style={{ background:'rgba(62,207,142,0.1)',border:'1px solid rgba(62,207,142,0.2)',borderRadius:7,padding:'4px 10px',fontSize:11,color:'#3ecf8e',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>📤 Senden</button>}
                    {c.status==='sent' && <span style={{ fontSize:11,color:'#5c5955' }}>{c.recipients_count||0} gesendet</span>}
                  </div>
                </div>
                {c.subject&&<div style={{ fontSize:13,color:'#9b9690',marginBottom:4 }}>Betreff: {c.subject}</div>}
                <div style={{ fontSize:12,color:'#5c5955',lineHeight:1.5,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical' }}>{c.message}</div>
              </div>
            ))}
            {campaigns.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Kampagnen</div>}
          </div>
        )}

        {/* STATISTIK */}
        {tab==='stats' && (
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,marginBottom:20,letterSpacing:'-0.02em' }}>Statistik</h1>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:14,marginBottom:24 }}>
              {[['👥','Kunden gesamt',stats.total||0],['📅','Neu diesen Monat',stats.thisMonth||0],['😴','Inaktiv (30 Tage)',stats.inactive||0],['📢','Kampagnen',campaigns.length]].map(([i,l,v])=>(
                <div key={l} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:20,textAlign:'center' }}>
                  <div style={{ fontSize:28,marginBottom:10 }}>{i}</div>
                  <div style={{ fontSize:24,fontWeight:900,letterSpacing:'-0.03em',marginBottom:4 }}>{v}</div>
                  <div style={{ fontSize:11,color:'#5c5955',textTransform:'uppercase',letterSpacing:'0.05em' }}>{l}</div>
                </div>
              ))}
            </div>
            <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,padding:24 }}>
              <div style={{ fontSize:13,fontWeight:500,color:'#9b9690',marginBottom:16 }}>TOP KUNDEN</div>
              {[...customers].sort((a,b)=>(b.total_spent||0)-(a.total_spent||0)).slice(0,10).map((c,i)=>(
                <div key={c.id} style={{ display:'flex',alignItems:'center',gap:12,padding:'10px 0',borderBottom:'1px solid rgba(255,255,255,0.04)',cursor:'pointer' }} onClick={()=>{setSelected(c);setTab('customers')}}>
                  <div style={{ width:24,fontSize:12,color:'#5c5955',textAlign:'center' }}>#{i+1}</div>
                  <div style={{ width:32,height:32,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,color:AC,flexShrink:0 }}>{(c.name||'?')[0]}</div>
                  <div style={{ flex:1 }}><div style={{ fontSize:13,fontWeight:500 }}>{c.name}</div><div style={{ fontSize:11,color:'#5c5955' }}>{c.total_visits||0} Besuche</div></div>
                  <div style={{ fontSize:14,fontWeight:700,color:AC }}>{fmt(c.total_spent||0)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Customer Modal */}
      {modal?.customer !== undefined && modal?.camp === undefined && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:500,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto',padding:28 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:20 }}><div style={{ fontSize:16,fontWeight:700 }}>{modal.customer?'Kunden bearbeiten':'Kunden anlegen'}</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10 }}>
              {[['name','Name *','Max Mustermann'],['email','E-Mail','max@gmail.com'],['phone','Telefon','+49 171…'],['city','Stadt','Stuttgart'],['birthday','Geburtstag',''],['address','Adresse','']].map(([k,l,p])=>(
                <div key={k} style={{ marginBottom:10 }}>
                  <div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>{l}</div>
                  <input type={k==='birthday'?'date':'text'} value={form[k]||''} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p} style={inp} />
                </div>
              ))}
            </div>
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Status</div>
              <select value={form.status||'active'} onChange={e=>setForm(p=>({...p,status:e.target.value}))} style={inp}>
                {['active','inactive','vip','blocked'].map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Tags (komma-getrennt)</div><input value={form.tags||''} onChange={e=>setForm(p=>({...p,tags:e.target.value}))} placeholder="Stammkunde, VIP, Newsletter" style={inp} /></div>
            <div style={{ marginBottom:20 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Notizen</div><textarea value={form.notes||''} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} placeholder="Besondere Infos über den Kunden…" style={{ ...inp,resize:'none',minHeight:70 }} /></div>
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end' }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveCustomer} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Campaign Modal */}
      {modal?.camp && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:500,maxWidth:'95vw',padding:28 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:20 }}><div style={{ fontSize:16,fontWeight:700 }}>Kampagne erstellen</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Sommer-Aktion'],['subject','Betreff','Exklusives Angebot nur für dich!']].map(([k,l,p])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>{l}</div><input value={form[k]||''} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Kanal</div>
              <select value={form.type||'email'} onChange={e=>setForm(p=>({...p,type:e.target.value}))} style={inp}>
                {['email','sms','push','whatsapp'].map(t=><option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Zielgruppe</div>
              <select value={form.target_segment||'all'} onChange={e=>setForm(p=>({...p,target_segment:e.target.value}))} style={inp}>
                <option value="all">Alle Kunden</option>
                <option value="active">Aktive Kunden</option>
                <option value="vip">VIP Kunden</option>
                <option value="inactive">Inaktive Kunden</option>
              </select>
            </div>
            <div style={{ marginBottom:20 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:4 }}>Nachricht *</div><textarea value={form.message||''} onChange={e=>setForm(p=>({...p,message:e.target.value}))} placeholder="Deine Nachricht an die Kunden…" style={{ ...inp,resize:'none',minHeight:100 }} /></div>
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end' }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveCampaign} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Als Entwurf speichern'}</button>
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
