import { useState, useEffect } from 'react'
import { getAnalytics } from '../../lib/supabase'
import { Card, AC } from './_ui'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`

export default function Analytics({ tenantId }) {
  const [data, setData] = useState([])
  const [days, setDays] = useState(30)

  useEffect(() => { if(tenantId) getAnalytics(tenantId, days).then(setData) }, [tenantId, days])

  const delivered = data.filter(o => o.status === 'delivered')
  const revenue = delivered.reduce((s,o) => s+Number(o.total||0), 0)
  const avg = delivered.length ? revenue/delivered.length : 0

  // Gruppieren nach Tag
  const byDay = {}
  delivered.forEach(o => {
    const d = new Date(o.created_at).toLocaleDateString('de',{day:'2-digit',month:'2-digit'})
    if(!byDay[d]) byDay[d]={count:0,revenue:0}
    byDay[d].count++; byDay[d].revenue += Number(o.total||0)
  })
  const days30 = Object.entries(byDay).slice(-14)
  const maxRev = Math.max(...days30.map(([,v])=>v.revenue), 1)

  return (
    <div>
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16 }}>
        <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',letterSpacing:'-0.02em' }}>Statistik</h1>
        <select value={days} onChange={e=>setDays(Number(e.target.value))} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'7px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}>
          {[7,14,30,90].map(d=><option key={d} value={d}>Letzte {d} Tage</option>)}
        </select>
      </div>
      <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12,marginBottom:16 }}>
        {[['💰','Umsatz',fmt(revenue)],['📦','Bestellungen',delivered.length],['💳','Ø Bestellwert',fmt(avg)],['📅','Aktive Tage',Object.keys(byDay).length]].map(([i,l,v])=>(
          <div key={l} style={{ background:'#111110',border:'1px solid rgba(255,255,255,0.06)',borderRadius:14,padding:18,textAlign:'center' }}>
            <div style={{ fontSize:24,marginBottom:8 }}>{i}</div>
            <div style={{ fontSize:20,fontWeight:800,color:'#f0ede8',marginBottom:2 }}>{v}</div>
            <div style={{ fontSize:11,color:'#5c5955',textTransform:'uppercase',letterSpacing:'0.06em' }}>{l}</div>
          </div>
        ))}
      </div>
      {days30.length > 0 && (
        <Card title="Umsatz-Verlauf">
          <div style={{ display:'flex',alignItems:'flex-end',gap:4,height:120,padding:'0 4px' }}>
            {days30.map(([date,val])=>(
              <div key={date} style={{ flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:4 }}>
                <div style={{ width:'100%',background:AC,borderRadius:'3px 3px 0 0',minHeight:4,height:`${Math.max(4,(val.revenue/maxRev)*100)}px`,transition:'height 0.3s',opacity:0.85 }} title={`${date}: ${fmt(val.revenue)}`} />
                <div style={{ fontSize:9,color:'#5c5955',transform:'rotate(-45deg)',whiteSpace:'nowrap',marginTop:2 }}>{date}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
