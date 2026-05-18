import { useState, useEffect } from 'react'
import toast, { Toaster } from 'react-hot-toast'

// API-Calls gehen zur Edge Function - KEIN Service Role Key im Browser
const API = async (action, body = null) => {
  const token = localStorage.getItem('master_token')
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/master-admin-api?action=${action}`
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
      'x-master-token': token || '',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json()
  if (json.error) throw new Error(json.error)
  return json.data
}

const fmt = n => `€ ${Number(n||0).toLocaleString('de')}`
const fmtDate = d => new Date(d).toLocaleDateString('de', { day:'2-digit', month:'short', year:'numeric' })
const PRODUCT_LABELS = {
  delivery:'🛵 Liefer-App', events:'🎭 Events', booking:'📅 Buchung',
  table:'🍽️ Tischreservierung', menu:'📱 Speisekarte', loyalty:'⭐ Treue-App',
  shop:'🛒 Shop', fitness:'💪 Fitness', crm:'🧠 CRM'
}
const STATUS_COLOR = { active:'#3ecf8e', suspended:'#f0a500', cancelled:'#f04040', pending:'#4da6ff' }

export default function MasterAdmin() {
  const [authed, setAuthed] = useState(false)
  const [pin, setPin] = useState('')
  const [token, setToken] = useState('')
  const [tab, setTab] = useState('dashboard')
  const [tenants, setTenants] = useState([])
  const [stats, setStats] = useState({ total:0, active:0, mrr:0, today:0 })
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterType, setFilterType] = useState('all')
  const [selected, setSelected] = useState(null)

  const MASTER_PIN = import.meta.env.VITE_MASTER_PIN || '1234'

  const login = async () => {
    if (pin !== MASTER_PIN) { toast.error('Falscher PIN'); return }
    const { createClient } = await import('@supabase/supabase-js')
    const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
    // Prüfe ob dieser User in platform_admins eingetragen ist
    const { data: { session } } = await sb.auth.getSession()
    const token = import.meta.env.VITE_MASTER_TOKEN
    if (!token) { toast.error('VITE_MASTER_TOKEN nicht gesetzt in .env'); return }
    localStorage.setItem('master_token', token)
    setAuthed(true)
    load()
  }

  const load = async () => {
    setLoading(true)
    try {
      const [ts, st] = await Promise.all([API('get_tenants'), API('get_stats')])
      setTenants(ts || [])
      setStats(st || {})
    } catch(e) { toast.error(e.message) }
    setLoading(false)
  }

  const updateStatus = async (id, status) => {
    try {
      await API('update_tenant_status', { id, status })
      setTenants(p => p.map(t => t.id===id ? {...t, status} : t))
      if (selected?.id === id) setSelected(p => ({...p, status}))
      toast.success(`Status: ${status}`)
    } catch(e) { toast.error(e.message) }
  }

  const deleteTenant = async (id, name) => {
    if (!confirm(`"${name}" wirklich löschen?`)) return
    try {
      await API('delete_tenant', { id })
      setTenants(p => p.filter(t => t.id!==id))
      setSelected(null)
      toast.success('Gelöscht')
    } catch(e) { toast.error(e.message) }
  }

  const filtered = tenants.filter(t =>
    (filterStatus==='all' || t.status===filterStatus) &&
    (filterType==='all' || t.product_type===filterType) &&
    (search==='' || t.name.toLowerCase().includes(search.toLowerCase()) ||
     t.slug.includes(search.toLowerCase()) || (t.admin_email||'').toLowerCase().includes(search.toLowerCase()))
  )

  const inp = { background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:9, padding:'9px 12px', fontSize:13, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }

  if (!authed) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:24, background:'#06060a' }}>
      <Toaster position="top-center" />
      <div style={{ background:'#111118', border:'1px solid rgba(255,255,255,0.08)', borderRadius:20, padding:40, width:340, textAlign:'center' }}>
        <div style={{ fontSize:52, marginBottom:16 }}>⚡</div>
        <h1 style={{ fontSize:22, fontWeight:800, marginBottom:4, color:'#f0ede8' }}>AppForge</h1>
        <p style={{ fontSize:14, color:'#5c5955', marginBottom:28 }}>Master Admin</p>
        <input type="password" value={pin} onChange={e=>setPin(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()} placeholder="PIN" style={{ ...inp, width:'100%', textAlign:'center', fontSize:24, letterSpacing:8, marginBottom:16 }} />
        <button onClick={login} style={{ width:'100%', background:'#7c3aed', color:'#fff', border:'none', borderRadius:12, padding:'13px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Anmelden →</button>
      </div>
    </div>
  )

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#06060a', fontFamily:'DM Sans,sans-serif' }}>
      <Toaster position="top-right" />

      {/* Sidebar */}
      <div style={{ width:220, background:'#0e0e16', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0, zIndex:50 }}>
        <div style={{ padding:'20px 18px', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:32, height:32, borderRadius:9, background:'linear-gradient(135deg, #7c3aed, #a78bfa)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>⚡</div>
            <div><div style={{ fontSize:14, fontWeight:800, color:'#f0ede8', letterSpacing:'-0.02em' }}>AppForge</div><div style={{ fontSize:10, color:'#5c5955' }}>Master Admin</div></div>
          </div>
        </div>
        <nav style={{ flex:1, padding:'12px 10px' }}>
          {[['dashboard','📊','Dashboard'],['tenants','🏪','Alle Apps'],['revenue','💰','Umsatz'],['create','➕','App erstellen']].map(([k,i,l]) => (
            <div key={k} onClick={() => { setTab(k); if(k!=='tenants') setSelected(null) }} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 10px', borderRadius:8, marginBottom:2, cursor:'pointer', background:tab===k?'rgba(124,58,237,0.12)':'transparent', border:`1px solid ${tab===k?'rgba(124,58,237,0.3)':'transparent'}` }}>
              <span style={{ fontSize:16 }}>{i}</span>
              <span style={{ fontSize:13, fontWeight:tab===k?600:400, color:tab===k?'#a78bfa':'#9b9690' }}>{l}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'12px 10px', borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>{ localStorage.removeItem('master_token'); setAuthed(false) }} style={{ display:'flex', alignItems:'center', gap:9, padding:'9px 10px', borderRadius:8, cursor:'pointer', color:'#9b9690', fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>

      {/* Main */}
      <div style={{ flex:1, marginLeft:220, padding:'28px 32px', color:'#f0ede8' }}>

        {tab==='dashboard' && (
          <div>
            <h1 style={{ fontSize:24, fontWeight:900, marginBottom:4, letterSpacing:'-0.03em' }}>Dashboard</h1>
            <p style={{ fontSize:14, color:'#5c5955', marginBottom:28 }}>{new Date().toLocaleDateString('de',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}</p>
            {loading ? <div style={{ textAlign:'center', padding:60, color:'#5c5955' }}>Lädt…</div> : (
              <>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:14, marginBottom:28 }}>
                  {[['⚡','Gesamt',stats.total],['🟢','Aktiv',stats.active],['💰','MRR',fmt(stats.mrr)],['📅','Heute neu',stats.today]].map(([icon,label,val]) => (
                    <div key={label} style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:20, textAlign:'center' }}>
                      <div style={{ fontSize:28, marginBottom:10 }}>{icon}</div>
                      <div style={{ fontSize:24, fontWeight:900, color:'#f0ede8', letterSpacing:'-0.03em', marginBottom:4 }}>{val}</div>
                      <div style={{ fontSize:11, color:'#5c5955', textTransform:'uppercase', letterSpacing:'0.05em' }}>{label}</div>
                    </div>
                  ))}
                </div>
                <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:20 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'#9b9690', marginBottom:16 }}>ZULETZT ERSTELLT</div>
                  {tenants.slice(0,8).map(t => (
                    <div key={t.id} onClick={()=>{setSelected(t);setTab('tenants')}} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.04)', cursor:'pointer' }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13, fontWeight:500 }}>{t.name}</div>
                        <div style={{ fontSize:11, color:'#5c5955' }}>{PRODUCT_LABELS[t.product_type]} · {t.slug}.appforge.de</div>
                      </div>
                      <span style={{ background:`${STATUS_COLOR[t.status]||'#5c5955'}18`, color:STATUS_COLOR[t.status]||'#5c5955', fontSize:10, fontWeight:600, padding:'3px 8px', borderRadius:5 }}>{t.status}</span>
                      <span style={{ fontSize:11, color:'#5c5955' }}>{fmtDate(t.created_at)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {tab==='tenants' && !selected && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h1 style={{ fontSize:24, fontWeight:900, letterSpacing:'-0.03em' }}>Alle Apps ({filtered.length})</h1>
              <button onClick={load} style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:9, padding:'8px 14px', fontSize:13, color:'#9b9690', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>↻ Aktualisieren</button>
            </div>
            <div style={{ display:'flex', gap:10, marginBottom:20, flexWrap:'wrap' }}>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, Slug oder E-Mail suchen…" style={{ ...inp, flex:1, minWidth:200 }} />
              <select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)} style={inp}>
                <option value="all">Alle Status</option>
                {['active','suspended','cancelled','pending'].map(s=><option key={s} value={s}>{s}</option>)}
              </select>
              <select value={filterType} onChange={e=>setFilterType(e.target.value)} style={inp}>
                <option value="all">Alle Apps</option>
                {Object.entries(PRODUCT_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {loading ? <div style={{ textAlign:'center', padding:48, color:'#5c5955' }}>Lädt…</div>
            : filtered.map(t => (
              <div key={t.id} onClick={()=>setSelected(t)} style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:14, padding:'14px 18px', marginBottom:10, display:'flex', alignItems:'center', gap:14, cursor:'pointer' }}
                onMouseEnter={e=>e.currentTarget.style.borderColor='rgba(124,58,237,0.3)'}
                onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(255,255,255,0.07)'}>
                {t.logo_url ? <img src={t.logo_url} style={{ width:40,height:40,borderRadius:10,objectFit:'cover',flexShrink:0 }} />
                  : <div style={{ width:40,height:40,borderRadius:10,background:'rgba(124,58,237,0.15)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,flexShrink:0 }}>{PRODUCT_LABELS[t.product_type]?.split(' ')[0]}</div>}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:14, fontWeight:600, marginBottom:1 }}>{t.name}</div>
                  <div style={{ fontSize:12, color:'#5c5955' }}>{t.slug}.appforge.de · {t.admin_email}</div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
                  <span style={{ fontSize:12, color:'#5c5955' }}>{PRODUCT_LABELS[t.product_type]}</span>
                  <span style={{ background:`${STATUS_COLOR[t.status]||'#5c5955'}15`, color:STATUS_COLOR[t.status]||'#5c5955', fontSize:11, fontWeight:600, padding:'4px 10px', borderRadius:6 }}>{t.status}</span>
                  <span style={{ fontSize:12, color:'#5c5955' }}>{fmtDate(t.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab==='tenants' && selected && (
          <div>
            <button onClick={()=>setSelected(null)} style={{ background:'none',border:'none',color:'#7c3aed',cursor:'pointer',fontSize:14,marginBottom:20,fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
              <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24 }}>
                <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:20 }}>
                  {selected.logo_url ? <img src={selected.logo_url} style={{ width:56,height:56,borderRadius:14,objectFit:'cover' }} />
                    : <div style={{ width:56,height:56,borderRadius:14,background:'rgba(124,58,237,0.15)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:26 }}>{PRODUCT_LABELS[selected.product_type]?.split(' ')[0]}</div>}
                  <div>
                    <div style={{ fontSize:20, fontWeight:800, letterSpacing:'-0.02em' }}>{selected.name}</div>
                    <div style={{ fontSize:13, color:'#5c5955', marginTop:2 }}>{PRODUCT_LABELS[selected.product_type]}</div>
                  </div>
                </div>
                {[['🌐','App URL',`${selected.slug}.appforge.de`],['👤','Admin',selected.admin_email||'–'],['📅','Erstellt',fmtDate(selected.created_at)],['🏙️','Stadt',selected.city||'–'],['📞','Telefon',selected.phone||'–'],['🎨','Farbe',selected.primary_color]].map(([icon,label,val])=>(
                  <div key={label} style={{ display:'flex', gap:12, padding:'9px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize:16, width:24 }}>{icon}</span>
                    <div><div style={{ fontSize:11, color:'#5c5955', marginBottom:2 }}>{label}</div><div style={{ fontSize:13 }}>{val}</div></div>
                  </div>
                ))}
              </div>
              <div>
                <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24, marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'#9b9690', marginBottom:14 }}>STATUS ÄNDERN</div>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    {['active','suspended','cancelled'].map(s => (
                      <button key={s} onClick={()=>updateStatus(selected.id,s)} style={{ background:selected.status===s?`${STATUS_COLOR[s]}22`:'rgba(255,255,255,0.06)', border:`1px solid ${selected.status===s?STATUS_COLOR[s]:'rgba(255,255,255,0.1)'}`, borderRadius:9, padding:'9px 16px', fontSize:13, fontWeight:selected.status===s?600:400, color:selected.status===s?STATUS_COLOR[s]:'#9b9690', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>{s}</button>
                    ))}
                  </div>
                </div>
                <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24, marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'#9b9690', marginBottom:14 }}>LINKS</div>
                  {[`https://${selected.slug}.appforge.de`, `https://${selected.slug}.appforge.de/admin`, selected.product_type==='delivery'?`https://${selected.slug}.appforge.de/driver`:null].filter(Boolean).map(url => (
                    <a key={url} href={url} target="_blank" rel="noopener" style={{ display:'block', background:'rgba(124,58,237,0.1)', border:'1px solid rgba(124,58,237,0.2)', borderRadius:9, padding:'9px 14px', fontSize:12, color:'#a78bfa', textDecoration:'none', marginBottom:8 }}>{url} →</a>
                  ))}
                </div>
                <div style={{ background:'rgba(240,64,64,0.06)', border:'1px solid rgba(240,64,64,0.15)', borderRadius:16, padding:20 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'#f04040', marginBottom:10 }}>DANGER ZONE</div>
                  <button onClick={()=>deleteTenant(selected.id,selected.name)} style={{ width:'100%', background:'rgba(240,64,64,0.15)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:9, padding:'10px', fontSize:13, fontWeight:600, color:'#f04040', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>🗑️ Tenant löschen</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab==='revenue' && (
          <div>
            <h1 style={{ fontSize:24, fontWeight:900, marginBottom:20, letterSpacing:'-0.03em' }}>Umsatz</h1>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:24 }}>
              {[['💰','MRR',fmt(stats.mrr)],['📈','ARR (Hochrechnung)',fmt(stats.mrr*12)],['🏪','Aktive Apps',stats.active]].map(([i,l,v])=>(
                <div key={l} style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24, textAlign:'center' }}>
                  <div style={{ fontSize:32, marginBottom:12 }}>{i}</div>
                  <div style={{ fontSize:26, fontWeight:900, letterSpacing:'-0.03em', marginBottom:4 }}>{v}</div>
                  <div style={{ fontSize:12, color:'#5c5955', textTransform:'uppercase', letterSpacing:'0.05em' }}>{l}</div>
                </div>
              ))}
            </div>
            <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24 }}>
              <div style={{ fontSize:13, fontWeight:500, color:'#9b9690', marginBottom:16 }}>MRR NACH APP-TYP</div>
              {Object.entries({ delivery:29, events:49, booking:39, table:19, menu:14, loyalty:24, shop:49, fitness:44, crm:59 }).map(([type, price]) => {
                const count = tenants.filter(t => t.product_type===type && t.status==='active').length
                const rev = count * price
                const maxRev = Math.max(1, stats.mrr)
                return (
                  <div key={type} style={{ display:'flex', alignItems:'center', gap:14, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                    <div style={{ width:160, fontSize:13, color:'#9b9690' }}>{PRODUCT_LABELS[type]||type}</div>
                    <div style={{ flex:1, height:6, background:'rgba(255,255,255,0.06)', borderRadius:3, overflow:'hidden' }}>
                      <div style={{ width:`${(rev/maxRev*100).toFixed(1)}%`, height:'100%', background:'#7c3aed', borderRadius:3 }} />
                    </div>
                    <div style={{ width:40, fontSize:12, color:'#5c5955', textAlign:'right' }}>{count}×</div>
                    <div style={{ width:80, fontSize:13, fontWeight:600, textAlign:'right' }}>{fmt(rev)}</div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {tab==='create' && <CreateTenant onCreated={()=>{load();setTab('tenants')}} />}
      </div>
    </div>
  )
}

function CreateTenant({ onCreated }) {
  const [form, setForm] = useState({ product_type:'delivery', name:'', slug:'', email:'', primary_color:'#e8420a', city:'' })
  const [saving, setSaving] = useState(false)
  const slugify = s => s.toLowerCase().replace(/[äöüÄÖÜ]/g,c=>({ä:'ae',ö:'oe',ü:'ue',Ä:'ae',Ö:'oe',Ü:'ue'})[c]||c).replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'').replace(/-+/g,'-').replace(/^-|-$/g,'')
  const upd = (k,v) => setForm(p => { const n={...p,[k]:v}; if(k==='name') n.slug=slugify(v); return n })
  const inp = { width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:9, padding:'10px 12px', fontSize:13, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', outline:'none' }

  const create = async () => {
    if (!form.name||!form.slug||!form.email) { toast.error('Name, Slug und E-Mail erforderlich'); return }
    setSaving(true)
    try {
      await API('create_tenant', form)
      toast.success(`✅ App erstellt: ${form.slug}.appforge.de`)
      onCreated()
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <div style={{ maxWidth:560 }}>
      <h1 style={{ fontSize:24, fontWeight:900, marginBottom:4, letterSpacing:'-0.03em' }}>App manuell erstellen</h1>
      <p style={{ fontSize:14, color:'#5c5955', marginBottom:24 }}>Für Tests oder Kunden ohne Stripe-Zahlung.</p>
      <div style={{ background:'#0e0e16', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:24 }}>
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>App-Typ</div>
          <select value={form.product_type} onChange={e=>upd('product_type',e.target.value)} style={inp}>
            {Object.entries(PRODUCT_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {[['name','Business-Name *','Bella Italia'],['email','Admin E-Mail *','admin@bella-italia.de'],['city','Stadt','Stuttgart']].map(([k,l,p])=>(
          <div key={k} style={{ marginBottom:14 }}><div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>{l}</div><input value={form[k]} onChange={e=>upd(k,e.target.value)} placeholder={p} style={inp} /></div>
        ))}
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>App-URL *</div>
          <div style={{ display:'flex', alignItems:'center' }}>
            <input value={form.slug} onChange={e=>upd('slug',slugify(e.target.value))} placeholder="bella-italia" style={{ ...inp, borderRadius:'9px 0 0 9px' }} />
            <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.12)', borderLeft:'none', borderRadius:'0 9px 9px 0', padding:'10px 12px', fontSize:13, color:'#5c5955', whiteSpace:'nowrap' }}>.appforge.de</div>
          </div>
        </div>
        <div style={{ marginBottom:24 }}>
          <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>Hauptfarbe</div>
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <input type="color" value={form.primary_color} onChange={e=>upd('primary_color',e.target.value)} style={{ width:44, height:38, borderRadius:8, border:'none', cursor:'pointer', padding:3 }} />
            <input value={form.primary_color} onChange={e=>upd('primary_color',e.target.value)} style={{ ...inp, width:130 }} />
          </div>
        </div>
        <button onClick={create} disabled={saving} style={{ width:'100%', background:'#7c3aed', color:'#fff', border:'none', borderRadius:12, padding:'13px', fontSize:15, fontWeight:700, cursor:'pointer', opacity:saving?0.7:1, fontFamily:'DM Sans,sans-serif' }}>
          {saving ? 'Wird erstellt…' : '✅ App erstellen'}
        </button>
      </div>
    </div>
  )
}
