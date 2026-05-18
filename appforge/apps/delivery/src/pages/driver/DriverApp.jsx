import { useState, useEffect, useRef } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { driverLogin, driverLogout, getDriverSession, getDriverOrders, updateOrderStatus, toggleDriverOnline, updateDriverLocation } from '../../lib/supabase'
import toast from 'react-hot-toast'

const fmt = n => `€ ${Number(n||0).toFixed(2)}`

export default function DriverApp() {
  const { tenant } = useTenant()
  const [session, setSession] = useState(() => getDriverSession())
  const [orders, setOrders] = useState([])
  const [isOnline, setIsOnline] = useState(false)
  const [tab, setTab] = useState('home')
  const [loading, setLoading] = useState(false)
  const gpsRef = useRef(null)
  const ac = tenant?.primary_color || '#f0a500'

  useEffect(() => {
    if (!session?.driver_id) return
    getDriverOrders(session.driver_id).then(setOrders)
  }, [session?.driver_id])

  useEffect(() => {
    if (!isOnline || !session?.driver_id || !navigator.geolocation) return
    gpsRef.current = navigator.geolocation.watchPosition(
      pos => updateDriverLocation(session.driver_id, pos.coords.latitude, pos.coords.longitude).catch(() => {}),
      () => {}, { enableHighAccuracy: true, maximumAge: 8000 }
    )
    return () => { if (gpsRef.current) navigator.geolocation.clearWatch(gpsRef.current) }
  }, [isOnline, session?.driver_id])

  const toggleOnline = async () => {
    const next = !isOnline
    setIsOnline(next)
    if (session?.driver_id) await toggleDriverOnline(session.driver_id, next).catch(() => {})
    toast.success(next ? '🟢 Du bist online' : '⚫ Du bist offline')
  }

  const advance = async (order) => {
    const NEXT = { ready:'picked_up', picked_up:'delivering', delivering:'delivered' }
    const next = NEXT[order.status]
    if (!next) return
    try {
      const updated = await updateOrderStatus(order.id, next)
      setOrders(p => p.map(o => o.id === order.id ? updated : o))
      if (next === 'delivered') toast.success(`✅ #${order.order_number} geliefert!`)
    } catch (e) { toast.error(e.message) }
  }

  if (!session) return <DriverLogin tenant={tenant} ac={ac} onLogin={s => setSession(s)} />

  const active = orders.filter(o => ['ready','picked_up','delivering'].includes(o.status))
  const done   = orders.filter(o => o.status === 'delivered')

  return (
    <div style={{ maxWidth:430, margin:'0 auto', minHeight:'100vh', background:'#0d0d0c', fontFamily:'DM Sans,sans-serif', paddingBottom:80 }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}`}</style>

      {/* Header */}
      <div style={{ background:'#111110', borderBottom:'1px solid rgba(255,255,255,0.07)', padding:'12px 16px', display:'flex', alignItems:'center', gap:12, position:'sticky', top:0, zIndex:100 }}>
        <div style={{ width:38, height:38, borderRadius:'50%', background:`${ac}22`, border:`2px solid ${ac}44`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, fontWeight:700, color:ac, flexShrink:0 }}>
          {(session.driver_name||'F')[0].toUpperCase()}
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:14, fontWeight:600, color:'#f0ede8' }}>{session.driver_name}</div>
          <div style={{ fontSize:11, color:'#5c5955' }}>{tenant?.name || 'Fahrer'}</div>
        </div>
        {/* Online Toggle */}
        <div onClick={toggleOnline} style={{ display:'flex', alignItems:'center', gap:6, cursor:'pointer' }}>
          <span style={{ fontSize:10, fontWeight:600, color:isOnline?'#3ecf8e':'#5c5955', textTransform:'uppercase' }}>{isOnline?'Online':'Offline'}</span>
          <div style={{ width:44, height:24, borderRadius:20, background:isOnline?'#3ecf8e':'rgba(255,255,255,0.1)', position:'relative', transition:'background 0.3s' }}>
            <div style={{ width:18, height:18, borderRadius:'50%', background:'#fff', position:'absolute', top:3, left:isOnline?23:3, transition:'left 0.3s', boxShadow:'0 1px 4px rgba(0,0,0,0.3)' }} />
          </div>
        </div>
        <button onClick={() => { driverLogout(); setSession(null) }} style={{ background:'none', border:'none', color:'#5c5955', cursor:'pointer', fontSize:18, padding:4 }}>⏻</button>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', background:'#111110', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
        {[[active.length,'Aktiv'],[done.filter(o=>new Date(o.created_at).toDateString()===new Date().toDateString()).length,'Heute'],[done.length,'Gesamt']].map(([v,l],i) => (
          <div key={l} style={{ textAlign:'center', padding:'10px 0', borderRight:i<2?'1px solid rgba(255,255,255,0.07)':'' }}>
            <div style={{ fontSize:18, fontWeight:700, color:ac }}>{v}</div>
            <div style={{ fontSize:10, color:'#5c5955', textTransform:'uppercase', letterSpacing:'0.05em', marginTop:1 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Active Orders */}
      <div style={{ padding:'14px 16px 80px' }}>
        {active.length === 0 ? (
          <div style={{ textAlign:'center', paddingTop:60 }}>
            <div style={{ fontSize:56, marginBottom:16 }}>{isOnline ? '🛵' : '⚫'}</div>
            <div style={{ fontSize:17, fontWeight:700, color:'#f0ede8', marginBottom:8 }}>{isOnline ? 'Warte auf Bestellungen' : 'Du bist offline'}</div>
            <div style={{ fontSize:13, color:'#5c5955' }}>{isOnline ? 'Bestellungen werden automatisch zugeteilt' : 'Schalte dich online um Bestellungen zu erhalten'}</div>
            {!isOnline && <button onClick={toggleOnline} style={{ marginTop:20, background:'#3ecf8e', color:'#000', border:'none', borderRadius:12, padding:'13px 28px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Online gehen</button>}
          </div>
        ) : active.map(order => {
          const LABELS = { ready:'✓ Abgeholt — beim Restaurant', picked_up:'✓ Beim Kunden angekommen', delivering:'✓ Beim Kunden angekommen' }
          const isAtRestaurant = order.status === 'ready'
          const target = isAtRestaurant
            ? `${tenant?.address||''}, ${tenant?.city||''}`
            : `${order.delivery_street}, ${order.delivery_zip} ${order.delivery_city}`
          return (
            <div key={order.id} style={{ background:'#111110', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, marginBottom:14, overflow:'hidden' }}>
              <div style={{ background:isAtRestaurant?'rgba(77,166,255,0.1)':'rgba(240,165,0,0.1)', padding:'12px 16px', display:'flex', gap:12, alignItems:'center' }}>
                <div style={{ fontSize:28 }}>{isAtRestaurant?'🏪':'🛵'}</div>
                <div>
                  <div style={{ fontSize:14, fontWeight:700, color:'#f0ede8' }}>{isAtRestaurant?'Zum Restaurant fahren':'Zum Kunden fahren'}</div>
                  <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)' }}>Bestellung #{order.order_number}</div>
                </div>
              </div>
              <div style={{ padding:'14px 16px' }}>
                {/* Adresse */}
                <div style={{ background:'rgba(255,255,255,0.04)', borderRadius:12, padding:14, marginBottom:12 }}>
                  <div style={{ fontSize:10, color:'#5c5955', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:8 }}>{isAtRestaurant?'📍 Abholung bei':'🏠 Lieferung an'}</div>
                  {isAtRestaurant ? (
                    <>
                      <div style={{ fontSize:15, fontWeight:700, color:'#f0ede8', marginBottom:2 }}>{tenant?.name}</div>
                      <div style={{ fontSize:13, color:'#9b9690' }}>{tenant?.address}, {tenant?.city}</div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize:15, fontWeight:700, color:'#f0ede8', marginBottom:2 }}>{order.customer_name}</div>
                      <div style={{ fontSize:13, color:'#9b9690' }}>{order.delivery_street}</div>
                      <div style={{ fontSize:13, color:'#9b9690', marginBottom:order.delivery_notes?6:0 }}>{order.delivery_zip} {order.delivery_city}</div>
                      {order.delivery_notes && <div style={{ background:'rgba(255,255,255,0.06)', borderRadius:8, padding:'7px 10px', fontSize:12, color:'#9b9690', marginBottom:6 }}>📝 {order.delivery_notes}</div>}
                      <a href={`tel:${order.customer_phone}`} style={{ fontSize:12, color:'#4da6ff', textDecoration:'none' }}>📞 {order.customer_phone}</a>
                    </>
                  )}
                  <a href={`https://maps.google.com/?q=${encodeURIComponent(target)}`} target="_blank" rel="noopener"
                    style={{ display:'block', marginTop:10, background:'#4da6ff', color:'#fff', borderRadius:9, padding:'9px', fontSize:13, fontWeight:600, textDecoration:'none', textAlign:'center' }}>
                    🗺️ Navigation öffnen
                  </a>
                </div>
                {/* Items */}
                <div style={{ background:'rgba(255,255,255,0.04)', borderRadius:12, padding:14, marginBottom:12 }}>
                  {(order.items||[]).map((item,i) => (
                    <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid rgba(255,255,255,0.05)', fontSize:13, color:'#9b9690' }}>
                      <span>{item.name} ×{item.qty}</span><span>{fmt(item.price*item.qty)}</span>
                    </div>
                  ))}
                  <div style={{ display:'flex', justifyContent:'space-between', marginTop:8, fontSize:13, fontWeight:700 }}>
                    <span style={{ color:'#f0ede8' }}>Gesamt</span>
                    <span style={{ color:ac }}>{fmt(order.total)}</span>
                  </div>
                  <div style={{ marginTop:4, fontSize:12, color:order.payment_method==='cash'?'#f59e0b':'#3ecf8e', fontWeight:600 }}>
                    {order.payment_method==='cash'?'💵 Bar kassieren!':'✓ Bereits bezahlt'}
                  </div>
                </div>
                {/* Action Button */}
                <button onClick={() => advance(order)} style={{ width:'100%', background:'#3ecf8e', color:'#000', border:'none', borderRadius:13, padding:'16px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                  {LABELS[order.status]}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Bottom Nav */}
      <div style={{ position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:430, background:'#111110', borderTop:'1px solid rgba(255,255,255,0.07)', display:'grid', gridTemplateColumns:'1fr 1fr', zIndex:90 }}>
        {[['home','🏠','Home'],['history','📋','Verlauf']].map(([k,icon,label]) => (
          <div key={k} onClick={() => setTab(k)} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2, cursor:'pointer', padding:'10px 0 20px' }}>
            <span style={{ fontSize:22 }}>{icon}</span>
            <span style={{ fontSize:10, color:tab===k?ac:'#5c5955', fontWeight:tab===k?600:400 }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function DriverLogin({ tenant, ac, onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { tenant: t } = useTenant()
  const tid = t?.id

  const login = async (e) => {
    e.preventDefault()
    if (!username || !password) { setError('Alle Felder ausfüllen'); return }
    if (!tid) { setError('App nicht geladen'); return }
    setError(''); setLoading(true)
    try { const s = await driverLogin(tid, username, password); onLogin(s) }
    catch (e) { setError(e.message) }
    setLoading(false)
  }

  const inp = { width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.14)', borderRadius:12, padding:'13px 15px', fontSize:14, color:'#f0ede8', outline:'none', fontFamily:'DM Sans,sans-serif' }

  return (
    <div style={{ minHeight:'100vh', background:'#0d0d0c', display:'flex', alignItems:'center', justifyContent:'center', padding:24, fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:340, background:'#111110', border:'1px solid rgba(255,255,255,0.08)', borderRadius:20, padding:32 }}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ fontSize:52, marginBottom:10 }}>🛵</div>
          <div style={{ fontSize:20, fontWeight:800, color:'#f0ede8' }}>Fahrer Login</div>
          <div style={{ fontSize:13, color:'#5c5955', marginTop:4 }}>{t?.name || 'Restaurant App'}</div>
        </div>
        <form onSubmit={login}>
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>Benutzername</div>
            <input value={username} onChange={e=>setUsername(e.target.value)} placeholder="marco" autoCapitalize="none" style={inp} />
          </div>
          <div style={{ marginBottom:20 }}>
            <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>Passwort</div>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" style={inp} />
          </div>
          {error && <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:8, padding:'10px 12px', fontSize:13, color:'#f04040', marginBottom:14 }}>{error}</div>}
          <button type="submit" disabled={loading} style={{ width:'100%', background:ac||'#f0a500', color:'#000', border:'none', borderRadius:12, padding:'14px', fontSize:15, fontWeight:700, cursor:'pointer', opacity:loading?0.7:1, fontFamily:'DM Sans,sans-serif' }}>
            {loading?'Einloggen…':'Einloggen →'}
          </button>
        </form>
      </div>
    </div>
  )
}
