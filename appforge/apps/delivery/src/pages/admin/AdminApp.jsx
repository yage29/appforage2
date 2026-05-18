import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getOrders, subscribeOrders, updateTenant } from '../../lib/supabase'
import toast from 'react-hot-toast'
import Overview  from './tabs/Overview'
import Orders    from './tabs/Orders'
import Menu      from './tabs/Menu'
import Delivery  from './tabs/Delivery'
import Promotions from './tabs/Promotions'
import ReviewsTab from './tabs/ReviewsTab'
import Analytics from './tabs/Analytics'
import Settings  from './tabs/Settings'

const TABS = [
  {id:'overview', icon:'📊', label:'Übersicht'},
  {id:'orders',   icon:'📋', label:'Bestellungen'},
  {id:'menu',     icon:'🍽️', label:'Speisekarte'},
  {id:'delivery', icon:'🛵', label:'Lieferung'},
  {id:'promotions',icon:'🎁',label:'Aktionen'},
  {id:'reviews',  icon:'⭐', label:'Bewertungen'},
  {id:'analytics',icon:'📈', label:'Statistik'},
  {id:'settings', icon:'⚙️', label:'Einstellungen'},
]

export default function AdminApp() {
  const { tenant, loading: tl } = useTenant()
  const [orders, setOrders] = useState([])
  const [tab, setTab] = useState('overview')
  const [isOpen, setIsOpen] = useState(true)
  const [toggling, setToggling] = useState(false)

  const tid = tenant?.id

  useEffect(() => {
    if (!tid) return
    setIsOpen(tenant?.settings?.is_open ?? true)
    getOrders(tid).then(setOrders)
  }, [tid])

  useEffect(() => {
    if (!tid) return
    const sub = subscribeOrders(tid,
      o => {
        setOrders(p => [o, ...p])
        // Sound-Benachrichtigung
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)()
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain); gain.connect(ctx.destination)
          osc.frequency.setValueAtTime(800, ctx.currentTime)
          osc.frequency.setValueAtTime(1000, ctx.currentTime + 0.1)
          osc.frequency.setValueAtTime(800, ctx.currentTime + 0.2)
          gain.gain.setValueAtTime(0.3, ctx.currentTime)
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
          osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4)
        } catch {}
        toast.success(`🔔 Neue Bestellung #${o.order_number}!`, { duration: 10000, style: { background:'#1c1b18', color:'#f0a500', fontWeight:700, fontSize:16 } })
      },
      o => setOrders(p => p.map(x => x.id === o.id ? o : x))
    )
    return () => sub.unsubscribe()
  }, [tid])

  const toggleOpen = async () => {
    if (!tid || toggling) return
    const next = !isOpen
    setIsOpen(next)
    setToggling(true)
    try {
      await updateTenant(tid, { settings: { ...(tenant?.settings || {}), is_open: next } })
      toast.success(next ? '🟢 Geöffnet' : '🔴 Geschlossen')
    } catch { setIsOpen(!next); toast.error('Fehler') }
    setToggling(false)
  }

  if (tl) return <div style={{ minHeight:'100vh', background:'#0a0a09', display:'flex', alignItems:'center', justifyContent:'center' }}><div style={{ width:28,height:28,border:'2px solid #f0a500',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a09',display:'flex',alignItems:'center',justifyContent:'center',color:'#f0ede8',fontFamily:'DM Sans,sans-serif' }}>App nicht gefunden</div>

  const pending = orders.filter(o => o.status === 'pending').length
  const props = { tenant, tenantId: tid, orders, setOrders }

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#0a0a09', fontFamily:'DM Sans,sans-serif' }}>
      {/* Sidebar */}
      <div style={{ width:210, background:'#111110', borderRight:'1px solid rgba(255,255,255,0.06)', display:'flex', flexDirection:'column', position:'fixed', top:0, bottom:0, zIndex:50 }}>
        <div style={{ padding:'18px 16px 14px', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display:'flex', alignItems:'center', gap:9, marginBottom:12 }}>
            {tenant.logo_url
              ? <img src={tenant.logo_url} style={{ width:34,height:34,borderRadius:8,objectFit:'cover' }} />
              : <div style={{ width:34,height:34,borderRadius:8,background:`${tenant.primary_color||'#f0a500'}33`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16 }}>🍽️</div>
            }
            <div style={{ overflow:'hidden' }}>
              <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis' }}>{tenant.name}</div>
              <div style={{ fontSize:10,color:'#5c5955' }}>Admin</div>
            </div>
          </div>
          {/* Open/Close Toggle */}
          <div onClick={toggleOpen} style={{ display:'flex',alignItems:'center',gap:8,background:isOpen?'rgba(62,207,142,0.1)':'rgba(240,64,64,0.1)',border:`1px solid ${isOpen?'rgba(62,207,142,0.25)':'rgba(240,64,64,0.25)'}`,borderRadius:8,padding:'7px 10px',cursor:'pointer' }}>
            <div style={{ width:32,height:17,borderRadius:10,background:isOpen?'#3ecf8e':'rgba(255,255,255,0.15)',position:'relative',transition:'background 0.3s' }}>
              <div style={{ width:13,height:13,borderRadius:'50%',background:'#fff',position:'absolute',top:2,left:isOpen?17:2,transition:'left 0.3s' }} />
            </div>
            <span style={{ fontSize:11,fontWeight:600,color:isOpen?'#3ecf8e':'#f04040' }}>{isOpen?'Geöffnet':'Geschlossen'}</span>
          </div>
        </div>
        <nav style={{ flex:1, padding:'10px 8px', overflowY:'auto' }}>
          {TABS.map(t => (
            <div key={t.id} onClick={() => setTab(t.id)} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===t.id?'rgba(240,165,0,0.1)':'transparent',border:`1px solid ${tab===t.id?'rgba(240,165,0,0.25)':'transparent'}`,position:'relative' }}>
              <span style={{ fontSize:15 }}>{t.icon}</span>
              <span style={{ fontSize:13,fontWeight:tab===t.id?600:400,color:tab===t.id?'#f0a500':'#9b9690' }}>{t.label}</span>
              {t.id==='orders' && pending>0 && <span style={{ marginLeft:'auto',background:'#f0a500',color:'#000',borderRadius:10,padding:'1px 7px',fontSize:10,fontWeight:700 }}>{pending}</span>}
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px', borderTop:'1px solid rgba(255,255,255,0.06)' }}>
          <div onClick={() => signOut().then(() => window.location.href = '/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>
            <span>🚪</span> Abmelden
          </div>
        </div>
      </div>
      {/* Content */}
      <div style={{ flex:1, marginLeft:210, padding:'24px 28px', maxWidth:'calc(100vw - 210px)' }}>
        {tab==='overview'    && <Overview    {...props} />}
        {tab==='orders'      && <Orders      {...props} />}
        {tab==='menu'        && <Menu        {...props} />}
        {tab==='delivery'    && <Delivery    {...props} />}
        {tab==='promotions'  && <Promotions  {...props} />}
        {tab==='reviews'     && <ReviewsTab  {...props} />}
        {tab==='analytics'   && <Analytics   {...props} />}
        {tab==='settings'    && <Settings    {...props} />}
      </div>
    </div>
  )
}
