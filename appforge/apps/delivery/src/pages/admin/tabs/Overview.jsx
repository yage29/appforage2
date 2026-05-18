import { STATUS_COLORS, Card, Badge } from './_ui'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`

export default function Overview({ orders }) {
  const today = orders.filter(o => new Date(o.created_at).toDateString() === new Date().toDateString())
  const revenue = today.filter(o => o.status === 'delivered').reduce((s,o) => s+Number(o.total||0), 0)
  const pending = orders.filter(o => o.status === 'pending').length
  const active  = orders.filter(o => ['confirmed','preparing','ready','picked_up','delivering'].includes(o.status)).length

  return (
    <div>
      <h1 style={{ fontSize:22, fontWeight:800, color:'#f0ede8', marginBottom:20, letterSpacing:'-0.02em' }}>Übersicht</h1>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:12, marginBottom:20 }}>
        {[
          ['📦', 'Ausstehend',    pending,          pending>0?'rgba(240,165,0,0.15)':'rgba(255,255,255,0.03)'],
          ['🚀', 'Aktiv',         active,           'rgba(77,166,255,0.1)'],
          ['✅', 'Heute geliefert',today.filter(o=>o.status==='delivered').length, 'rgba(62,207,142,0.1)'],
          ['💰', 'Umsatz heute',  fmt(revenue),     'rgba(240,165,0,0.1)'],
        ].map(([icon,label,val,bg]) => (
          <div key={label} style={{ background:bg, border:'1px solid rgba(255,255,255,0.07)', borderRadius:14, padding:18, textAlign:'center' }}>
            <div style={{ fontSize:28, marginBottom:8 }}>{icon}</div>
            <div style={{ fontSize:22, fontWeight:800, color:'#f0ede8', marginBottom:4 }}>{val}</div>
            <div style={{ fontSize:11, color:'#5c5955', textTransform:'uppercase', letterSpacing:'0.06em' }}>{label}</div>
          </div>
        ))}
      </div>
      <Card title="Aktuelle Bestellungen">
        {orders.slice(0,10).length === 0 ? (
          <div style={{ textAlign:'center', padding:32, color:'#5c5955', fontSize:13 }}>Noch keine Bestellungen</div>
        ) : orders.slice(0,10).map(o => {
          const s = STATUS_COLORS[o.status] || STATUS_COLORS.pending
          return (
            <div key={o.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 0', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ width:36, height:36, borderRadius:8, background:'rgba(255,255,255,0.04)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'#9b9690', flexShrink:0 }}>#{o.order_number}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:500, color:'#f0ede8' }}>{o.customer_name}</div>
                <div style={{ fontSize:11, color:'#5c5955', marginTop:1 }}>{o.delivery_street}</div>
              </div>
              <Badge color={s.bg} textColor={s.color}>{s.label}</Badge>
              <div style={{ fontSize:13, fontWeight:600, color:'#f0a500' }}>{fmt(o.total)}</div>
            </div>
          )
        })}
      </Card>
    </div>
  )
}
