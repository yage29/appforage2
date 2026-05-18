import { useState, useEffect } from 'react'
import { updateOrderStatus, assignDriver, getDrivers } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import { Card, Btn, Badge, STATUS_COLORS, AC } from './_ui'
import toast from 'react-hot-toast'

const fmt = n => `€ ${Number(n||0).toFixed(2)}`
const fmtTime = d => new Date(d).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' })

const NEXT = { pending:'confirmed', confirmed:'preparing', preparing:'ready', ready:'picked_up', picked_up:'delivering', delivering:'delivered' }
const NEXT_LABEL = { pending:'✓ Annehmen', confirmed:'▶ Zubereitung starten', preparing:'✓ Fertig zum Abholen', ready:'🛵 Abgeholt', picked_up:'🚗 Unterwegs', delivering:'✅ Geliefert' }

export default function Orders({ tenantId, orders, setOrders }) {
  const [filter, setFilter] = useState('active')
  const [mode, setMode] = useState('list') // list | kitchen
  const [updating, setUpdating] = useState(null)
  const [drivers, setDrivers] = useState([])
  const [selected, setSelected] = useState(null)
  const [tipModal, setTipModal] = useState(null)
  const [tipAmount, setTipAmount] = useState('')

  useEffect(() => { if(tenantId) getDrivers(tenantId).then(setDrivers) }, [tenantId])

  const filtered = orders.filter(o => {
    if (filter === 'active') return !['delivered','cancelled'].includes(o.status)
    if (filter === 'delivered') return o.status === 'delivered'
    if (filter === 'kitchen') return ['confirmed','preparing'].includes(o.status)
    return true
  })

  const advance = async (order) => {
    const next = NEXT[order.status]
    if (!next || updating) return
    setUpdating(order.id)
    try {
      const updated = await updateOrderStatus(order.id, next)
      setOrders(p => p.map(o => o.id === order.id ? updated : o))
      toast.success(`Status: ${STATUS_COLORS[next]?.label}`)
    } catch (e) { toast.error(e.message) }
    setUpdating(null)
  }

  const cancel = async (order) => {
    if (!confirm(`Bestellung #${order.order_number} wirklich stornieren?`)) return
    try {
      const updated = await updateOrderStatus(order.id, 'cancelled')
      setOrders(p => p.map(o => o.id === order.id ? updated : o))
      toast.success('Storniert')
    } catch (e) { toast.error(e.message) }
  }

  const doAssign = async (orderId, driverId) => {
    try {
      const updated = await assignDriver(orderId, driverId)
      setOrders(p => p.map(o => o.id === orderId ? updated : o))
      toast.success('Fahrer zugewiesen')
    } catch (e) { toast.error(e.message) }
  }

  const addTip = async () => {
    if (!tipAmount || isNaN(Number(tipAmount))) { toast.error('Betrag eingeben'); return }
    const tip = parseFloat(tipAmount)
    try {
      await supabase.from('orders').update({ tip: tip, total: Number(tipModal.total) + tip }).eq('id', tipModal.id)
      setOrders(p => p.map(o => o.id === tipModal.id ? { ...o, tip, total: Number(o.total) + tip } : o))
      setTipModal(null); setTipAmount('')
      toast.success(`Trinkgeld ${fmt(tip)} hinzugefügt`)
    } catch (e) { toast.error(e.message) }
  }

  // ── KÜCHENMODUS ──
  if (mode === 'kitchen') {
    const kitchenOrders = orders.filter(o => ['confirmed','preparing'].includes(o.status))
    return (
      <div style={{ background:'#0a0a09', minHeight:'100vh', padding:'16px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
          <h1 style={{ fontSize:22, fontWeight:800, color:'#f0ede8' }}>🍳 Küchenmodus</h1>
          <button onClick={()=>setMode('list')} style={{ background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8, padding:'8px 14px', fontSize:13, color:'#9b9690', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>← Normale Ansicht</button>
        </div>
        {kitchenOrders.length === 0 ? (
          <div style={{ textAlign:'center', padding:80, color:'#5c5955', fontSize:16 }}>
            <div style={{ fontSize:56, marginBottom:16 }}>✅</div>
            Keine offenen Bestellungen in der Küche
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(320px, 1fr))', gap:16 }}>
            {kitchenOrders.map(o => {
              const isNew = o.status === 'confirmed'
              const minutesAgo = Math.floor((Date.now() - new Date(o.confirmed_at || o.created_at).getTime()) / 60000)
              return (
                <div key={o.id} style={{ background: isNew ? '#1a0f0a' : '#0a1a0a', border:`2px solid ${isNew?'#f0a500':'#3ecf8e'}`, borderRadius:16, padding:20 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
                    <div>
                      <div style={{ fontSize:20, fontWeight:900, color:'#f0ede8' }}>#{o.order_number}</div>
                      <div style={{ fontSize:12, color:minutesAgo > 20 ? '#f04040' : '#9b9690', marginTop:2 }}>⏱ {minutesAgo} Min{minutesAgo > 20 ? ' — EILIG!' : ''}</div>
                    </div>
                    <span style={{ background:isNew?'rgba(240,165,0,0.2)':'rgba(62,207,142,0.2)', color:isNew?'#f0a500':'#3ecf8e', fontSize:12, fontWeight:700, padding:'4px 12px', borderRadius:8 }}>
                      {isNew ? '🆕 NEU' : '👨‍🍳 IN ARBEIT'}
                    </span>
                  </div>
                  <div style={{ borderTop:'1px solid rgba(255,255,255,0.07)', paddingTop:14, marginBottom:14 }}>
                    {(o.items||[]).map((item,i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'6px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                        <div style={{ width:28, height:28, borderRadius:6, background:'rgba(240,165,0,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, color:'#f0a500', flexShrink:0 }}>{item.qty}×</div>
                        <div style={{ fontSize:14, fontWeight:500, color:'#f0ede8' }}>{item.name}</div>
                      </div>
                    ))}
                  </div>
                  {o.delivery_notes && (
                    <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.2)', borderRadius:8, padding:'8px 12px', fontSize:12, color:'#f87171', marginBottom:14 }}>
                      📝 {o.delivery_notes}
                    </div>
                  )}
                  <div style={{ display:'flex', gap:8 }}>
                    {NEXT[o.status] && (
                      <button onClick={()=>advance(o)} disabled={updating===o.id}
                        style={{ flex:1, background:isNew?'#f0a500':'#3ecf8e', color:'#000', border:'none', borderRadius:10, padding:'12px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                        {updating===o.id ? '…' : NEXT_LABEL[o.status]}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── LISTEN-MODUS ──
  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <h1 style={{ fontSize:22, fontWeight:800, color:'#f0ede8', letterSpacing:'-0.02em' }}>Bestellungen</h1>
        <button onClick={()=>setMode('kitchen')} style={{ background:'rgba(240,165,0,0.12)', border:'1px solid rgba(240,165,0,0.25)', borderRadius:9, padding:'8px 14px', fontSize:13, fontWeight:600, color:'#f0a500', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
          🍳 Küchenmodus
        </button>
      </div>

      {/* Filter */}
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {[['active','Aktiv'],['kitchen','Küche'],['delivered','Geliefert'],['all','Alle']].map(([k,l]) => (
          <button key={k} onClick={()=>setFilter(k)} style={{ padding:'7px 14px', borderRadius:20, border:`1px solid ${filter===k?AC:'rgba(255,255,255,0.1)'}`, background:filter===k?`${AC}15`:'transparent', color:filter===k?AC:'#9b9690', fontSize:12, fontWeight:500, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>{l}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card><div style={{ textAlign:'center', padding:40, color:'#5c5955', fontSize:13 }}>Keine Bestellungen</div></Card>
      ) : filtered.map(o => {
        const st = STATUS_COLORS[o.status] || STATUS_COLORS.pending
        const nextAction = NEXT[o.status]
        const minutesAgo = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 60000)
        return (
          <div key={o.id} style={{ background:'#111110', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, marginBottom:14, overflow:'hidden' }}>
            <div style={{ padding:'13px 16px', borderBottom:'1px solid rgba(255,255,255,0.05)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ fontSize:14, fontWeight:700, color:'#f0ede8' }}>#{o.order_number}</span>
                <Badge color={st.bg} textColor={st.color}>{st.label}</Badge>
                {minutesAgo > 20 && o.status === 'pending' && <Badge color="rgba(240,64,64,0.12)" textColor="#f04040">⚠️ {minutesAgo} Min</Badge>}
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ fontSize:14, fontWeight:700, color:AC }}>{fmt(o.total)}</span>
                <span style={{ fontSize:11, color:'#5c5955' }}>{fmtTime(o.created_at)}</span>
              </div>
            </div>
            <div style={{ padding:'12px 16px' }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
                <div>
                  <div style={{ fontSize:11, color:'#5c5955', marginBottom:3 }}>Kunde</div>
                  <div style={{ fontSize:13, fontWeight:500, color:'#f0ede8' }}>{o.customer_name}</div>
                  <div style={{ fontSize:12, color:'#9b9690' }}>{o.customer_phone}</div>
                </div>
                <div>
                  <div style={{ fontSize:11, color:'#5c5955', marginBottom:3 }}>Adresse</div>
                  <div style={{ fontSize:13, color:'#f0ede8' }}>{o.delivery_street}</div>
                  <div style={{ fontSize:12, color:'#9b9690' }}>{o.delivery_zip} {o.delivery_city}</div>
                </div>
              </div>
              {/* Items */}
              <div style={{ borderTop:'1px solid rgba(255,255,255,0.05)', paddingTop:10, marginBottom:10 }}>
                {(o.items||[]).map((item,i) => (
                  <div key={i} style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#9b9690', padding:'3px 0' }}>
                    <span>{item.name} ×{item.qty}</span><span>{fmt(item.price*item.qty)}</span>
                  </div>
                ))}
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#5c5955', padding:'3px 0' }}>
                  <span>Lieferung</span><span>{fmt(o.delivery_fee)}</span>
                </div>
                {o.discount > 0 && <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#3ecf8e', padding:'3px 0' }}><span>Rabatt</span><span>-{fmt(o.discount)}</span></div>}
                {o.tip > 0 && <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#f0a500', padding:'3px 0' }}><span>Trinkgeld</span><span>+{fmt(o.tip)}</span></div>}
                <div style={{ display:'flex', justifyContent:'space-between', fontWeight:700, fontSize:14, color:'#f0ede8', padding:'5px 0 0', borderTop:'1px solid rgba(255,255,255,0.05)', marginTop:3 }}>
                  <span>Gesamt</span><span style={{ color:AC }}>{fmt(o.total)}</span>
                </div>
              </div>
              {o.delivery_notes && <div style={{ background:'rgba(240,165,0,0.07)', border:'1px solid rgba(240,165,0,0.15)', borderRadius:8, padding:'8px 12px', fontSize:12, color:'#f0a500', marginBottom:10 }}>📝 {o.delivery_notes}</div>}
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10 }}>
                <span style={{ fontSize:12, color:o.payment_method==='cash'?'#f59e0b':'#3ecf8e', fontWeight:600 }}>{o.payment_method==='cash'?'💵 Bar':'💳 Karte'}</span>
                {o.driver_id && o.drivers?.name && <span style={{ fontSize:12, color:'#9b9690' }}>🛵 {o.drivers.name}</span>}
              </div>
              {/* Fahrer zuweisen */}
              {['ready','confirmed','preparing'].includes(o.status) && drivers.length > 0 && (
                <div style={{ marginBottom:10 }}>
                  <div style={{ fontSize:11, color:'#5c5955', marginBottom:4 }}>Fahrer zuweisen</div>
                  <select onChange={e=>e.target.value&&doAssign(o.id,e.target.value)} defaultValue="" style={{ width:'100%', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8, padding:'7px 10px', fontSize:12, color:'#f0ede8', fontFamily:'DM Sans,sans-serif', cursor:'pointer' }}>
                    <option value="">Fahrer wählen…</option>
                    {drivers.map(d=><option key={d.id} value={d.id}>{d.name} {d.is_online?'🟢':'⚫'}</option>)}
                  </select>
                </div>
              )}
              {/* Aktionen */}
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                {nextAction && <Btn onClick={()=>advance(o)} loading={updating===o.id}>{NEXT_LABEL[o.status]}</Btn>}
                {o.status === 'pending' && <Btn onClick={()=>cancel(o)} danger ghost small>Stornieren</Btn>}
                {o.status === 'delivered' && <Btn onClick={()=>setTipModal(o)} ghost small>💰 Trinkgeld</Btn>}
              </div>
            </div>
          </div>
        )
      })}

      {/* Trinkgeld Modal */}
      {tipModal && (
        <div onClick={e=>e.target===e.currentTarget&&setTipModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111110',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:340,padding:24 }}>
            <div style={{ fontSize:16,fontWeight:700,color:'#f0ede8',marginBottom:6 }}>Trinkgeld hinzufügen</div>
            <div style={{ fontSize:13,color:'#5c5955',marginBottom:16 }}>Bestellung #{tipModal.order_number}</div>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginBottom:16 }}>
              {['1.00','2.00','5.00'].map(a=><button key={a} onClick={()=>setTipAmount(a)} style={{ background:tipAmount===a?`${AC}15`:'rgba(255,255,255,0.06)',border:`1px solid ${tipAmount===a?AC:'rgba(255,255,255,0.1)'}`,borderRadius:9,padding:'10px',fontSize:14,fontWeight:600,color:tipAmount===a?AC:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{fmt(parseFloat(a))}</button>)}
            </div>
            <input type="number" value={tipAmount} onChange={e=>setTipAmount(e.target.value)} placeholder="Eigener Betrag" style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'10px 12px',fontSize:14,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',marginBottom:16 }} />
            <div style={{ display:'flex',gap:8 }}>
              <Btn onClick={()=>setTipModal(null)} ghost>Abbrechen</Btn>
              <Btn onClick={addTip}>Hinzufügen</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
