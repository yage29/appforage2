import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getShopProducts, getShopCategories } from '../../lib/supabase'
const fmt = n => `€ ${Number(n).toFixed(2)}`
export default function MarketApp() {
  const { tenant, loading } = useTenant()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [activeCat, setActiveCat] = useState('all')
  const [search, setSearch] = useState('')
  const accent = tenant?.primary_color || '#db2777'
  useEffect(() => { if (!tenant?.id) return; Promise.all([getShopProducts(tenant.id), getShopCategories(tenant.id)]).then(([p,c])=>{ setProducts(p); setCategories(c) }) }, [tenant?.id])
  const filtered = products.filter(p => (activeCat==='all'||p.category_id===activeCat) && p.name.toLowerCase().includes(search.toLowerCase()))
  if (loading) return <div style={{ minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#f5f5f8' }}><div style={{ width:28,height:28,border:`3px solid ${accent}`,borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
  return (
    <div style={{ maxWidth:1100,margin:'0 auto',minHeight:'100vh',fontFamily:'DM Sans,sans-serif',background:'#f5f5f8' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ background:'#fff',borderBottom:'1px solid #eee',padding:'16px 24px',display:'flex',alignItems:'center',gap:16 }}>
        {tenant?.logo_url&&<img src={tenant.logo_url} style={{ width:42,height:42,borderRadius:10,objectFit:'cover' }} />}
        <h1 style={{ fontSize:20,fontWeight:800,margin:0,flex:1 }}>{tenant?.name||'Marktplatz'}</h1>
        <div style={{ position:'relative' }}><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Produkte suchen…" style={{ background:'#f5f5f5',border:'1.5px solid #eee',borderRadius:10,padding:'9px 14px 9px 36px',fontSize:13,fontFamily:'DM Sans,sans-serif',outline:'none',width:220 }} /><span style={{ position:'absolute',left:11,top:'50%',transform:'translateY(-50%)',fontSize:13,opacity:0.5 }}>🔍</span></div>
      </div>
      <div style={{ display:'flex',gap:0 }}>
        {categories.length>0&&<div style={{ width:180,flexShrink:0,background:'#fff',borderRight:'1px solid #eee',minHeight:'calc(100vh - 74px)',padding:'16px 0' }}>
          <div style={{ fontSize:11,color:'#999',textTransform:'uppercase',letterSpacing:'0.07em',padding:'0 16px',marginBottom:8 }}>Kategorien</div>
          {[{id:'all',name:'Alle Produkte'},...categories].map(c=><div key={c.id} onClick={()=>setActiveCat(c.id)} style={{ padding:'10px 16px',cursor:'pointer',fontSize:14,fontWeight:activeCat===c.id?600:400,color:activeCat===c.id?accent:'#18160f',background:activeCat===c.id?`${accent}10`:'transparent',borderLeft:`2px solid ${activeCat===c.id?accent:'transparent'}` }}>{c.name}</div>)}
        </div>}
        <div style={{ flex:1,padding:20 }}>
          <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:16 }}>
            {filtered.map(p=>(
              <div key={p.id} style={{ background:'#fff',borderRadius:14,overflow:'hidden',boxShadow:'0 1px 4px rgba(0,0,0,0.06)',transition:'transform 0.15s',cursor:'pointer' }} onMouseEnter={e=>e.currentTarget.style.transform='translateY(-2px)'} onMouseLeave={e=>e.currentTarget.style.transform='none'}>
                <div style={{ height:160,background:'#f5f5f5',display:'flex',alignItems:'center',justifyContent:'center',fontSize:48,overflow:'hidden' }}>{p.image_url?<img src={p.image_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} />:'🛍️'}</div>
                <div style={{ padding:14 }}>
                  <div style={{ fontSize:14,fontWeight:600,marginBottom:4 }}>{p.name}</div>
                  {p.description&&<div style={{ fontSize:12,color:'#6b6560',marginBottom:8,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical' }}>{p.description}</div>}
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                    <div>
                      {p.compare_price&&<div style={{ fontSize:11,color:'#b0b0b0',textDecorationLine:'line-through' }}>{fmt(p.compare_price)}</div>}
                      <div style={{ fontSize:16,fontWeight:800,color:accent }}>{fmt(p.price)}</div>
                    </div>
                    <button style={{ background:accent,color:'#fff',border:'none',borderRadius:9,padding:'8px 14px',fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Kaufen</button>
                  </div>
                </div>
              </div>
            ))}
            {filtered.length===0&&<div style={{ gridColumn:'1/-1',textAlign:'center',padding:60,color:'#b0b0b0',fontSize:14 }}>{products.length===0?'Noch keine Produkte':'Kein Produkt gefunden'}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
