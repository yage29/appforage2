import { useState, useEffect, useRef } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getCategories, getMenu } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => `€ ${Number(n).toFixed(2)}`
const ALLERGEN_ICONS = { Gluten:'🌾', Milch:'🥛', Eier:'🥚', Nüsse:'🥜', Fisch:'🐟', Soja:'🫘', Sesam:'🌰' }

export default function MenuApp() {
  const { tenant, loading: tLoading } = useTenant()
  const [categories, setCategories] = useState([])
  const [menu, setMenu] = useState([])
  const [activeCat, setActiveCat] = useState('all')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null)
  const [showQR, setShowQR] = useState(false)
  const ac = tenant?.primary_color || '#d97706'
  const catRefs = useRef({})

  useEffect(() => {
    if (!tenant?.id) return
    Promise.all([getCategories(tenant.id), getMenu(tenant.id)])
      .then(([cats, items]) => { setCategories(cats); setMenu(items) })
  }, [tenant?.id])

  const filtered = menu.filter(item =>
    item.is_available !== false &&
    (activeCat === 'all' || item.category_id === activeCat) &&
    (search === '' || item.name.toLowerCase().includes(search.toLowerCase()) || (item.description||'').toLowerCase().includes(search.toLowerCase()))
  )

  const scrollToCategory = (catId) => {
    setActiveCat(catId)
    catRefs.current[catId]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // QR-Code URL für diese Speisekarte
  const menuUrl = window.location.href
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(menuUrl)}`

  if (tLoading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee' }}>
      <div style={{ width:28,height:28,border:`3px solid ${ac}`,borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite' }} />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  )

  return (
    <div style={{ maxWidth:480, margin:'0 auto', minHeight:'100vh', fontFamily:'DM Sans,sans-serif', background:'#f5f2ee' }}>
      <Toaster position="bottom-center" />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>

      {/* Header */}
      <div style={{ background:'#1c1b18', color:'#fff', padding:'24px 20px 16px', position:'sticky', top:0, zIndex:50 }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:14 }}>
          {tenant?.logo_url ? <img src={tenant.logo_url} style={{ width:48,height:48,borderRadius:12,objectFit:'cover',flexShrink:0 }} /> : <div style={{ width:48,height:48,borderRadius:12,background:`${ac}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0 }}>🍽️</div>}
          <div style={{ flex:1 }}>
            <h1 style={{ fontSize:18,fontWeight:800,margin:0 }}>{tenant?.name}</h1>
            <p style={{ fontSize:12,color:'rgba(255,255,255,0.4)',margin:0,marginTop:2 }}>Digitale Speisekarte</p>
          </div>
          <button onClick={() => setShowQR(true)} style={{ background:'rgba(255,255,255,0.1)',border:'1px solid rgba(255,255,255,0.15)',borderRadius:10,padding:'8px 12px',fontSize:12,color:'rgba(255,255,255,0.7)',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
            📷 QR-Code
          </button>
        </div>
        {/* Suche */}
        <div style={{ position:'relative',marginBottom:12 }}>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Gericht suchen…"
            style={{ width:'100%',background:'rgba(255,255,255,0.1)',border:'1px solid rgba(255,255,255,0.15)',borderRadius:10,padding:'9px 12px 9px 36px',fontSize:13,color:'#fff',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
          <span style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',color:'rgba(255,255,255,0.4)' }}>🔍</span>
        </div>
        {/* Kategorien */}
        <div style={{ display:'flex',gap:6,overflowX:'auto',scrollbarWidth:'none',paddingBottom:4 }}>
          {[{id:'all',name:'Alle'},...categories].map(cat => (
            <button key={cat.id} onClick={() => scrollToCategory(cat.id)}
              style={{ flexShrink:0,padding:'7px 16px',borderRadius:20,border:'1.5px solid',cursor:'pointer',fontSize:12,fontFamily:'DM Sans,sans-serif',fontWeight:500,background:activeCat===cat.id?ac:'transparent',borderColor:activeCat===cat.id?ac:'rgba(255,255,255,0.2)',color:activeCat===cat.id?'#fff':'rgba(255,255,255,0.6)',transition:'all 0.15s' }}>
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding:'16px 16px 40px' }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign:'center', paddingTop:60, color:'#888' }}>
            <div style={{ fontSize:48,marginBottom:14 }}>🔍</div>
            <div style={{ fontSize:15 }}>{search ? `Nichts gefunden für "${search}"` : 'Keine Gerichte verfügbar'}</div>
          </div>
        ) : (
          // Nach Kategorien gruppiert anzeigen
          activeCat === 'all' ? categories.map(cat => {
            const catItems = filtered.filter(i => i.category_id === cat.id)
            if (catItems.length === 0) return null
            return (
              <div key={cat.id} ref={el => catRefs.current[cat.id] = el}>
                <div style={{ fontSize:12,fontWeight:700,color:'#888',textTransform:'uppercase',letterSpacing:'0.08em',margin:'20px 0 10px',padding:'0 4px' }}>{cat.name}</div>
                {catItems.map(item => <MenuItem key={item.id} item={item} ac={ac} onClick={() => setDetail(item)} />)}
              </div>
            )
          }) : filtered.map(item => <MenuItem key={item.id} item={item} ac={ac} onClick={() => setDetail(item)} />)
        )}
      </div>

      {/* Detail Modal */}
      {detail && (
        <div onClick={e=>e.target===e.currentTarget&&setDetail(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',zIndex:200,display:'flex',alignItems:'flex-end' }}>
          <div style={{ background:'#fff',borderRadius:'20px 20px 0 0',width:'100%',maxHeight:'85vh',overflowY:'auto',padding:24 }}>
            {detail.image_url && <img src={detail.image_url} style={{ width:'100%',height:200,objectFit:'cover',borderRadius:14,marginBottom:16 }} />}
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:12 }}>
              <h2 style={{ fontSize:22,fontWeight:800,margin:0,color:'#18160f',flex:1 }}>{detail.name}</h2>
              <span style={{ fontSize:22,fontWeight:800,color:ac,marginLeft:12 }}>{fmt(detail.price)}</span>
            </div>
            {detail.description && <p style={{ fontSize:14,color:'#6b6560',lineHeight:1.7,marginBottom:16 }}>{detail.description}</p>}
            {(detail.allergens||[]).length > 0 && (
              <div>
                <div style={{ fontSize:12,color:'#888',marginBottom:8 }}>ALLERGENE</div>
                <div style={{ display:'flex',gap:6,flexWrap:'wrap' }}>
                  {detail.allergens.map(a => (
                    <span key={a} style={{ background:'rgba(0,0,0,0.06)',borderRadius:20,padding:'4px 10px',fontSize:12,color:'#6b6560' }}>
                      {ALLERGEN_ICONS[a] || '⚠️'} {a}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <button onClick={() => setDetail(null)} style={{ width:'100%',background:'rgba(0,0,0,0.08)',border:'none',borderRadius:13,padding:'14px',fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif',marginTop:20,color:'#18160f' }}>Schließen</button>
          </div>
        </div>
      )}

      {/* QR-Code Modal */}
      {showQR && (
        <div onClick={e=>e.target===e.currentTarget&&setShowQR(false)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:24 }}>
          <div style={{ background:'#fff',borderRadius:20,padding:28,textAlign:'center',maxWidth:300,width:'100%' }}>
            <h2 style={{ fontSize:18,fontWeight:800,marginBottom:4,color:'#18160f' }}>QR-Code</h2>
            <p style={{ fontSize:13,color:'#6b6560',marginBottom:16 }}>Scanne diesen Code um die Speisekarte zu öffnen</p>
            <img src={qrUrl} alt="QR Code" style={{ width:200,height:200,borderRadius:12,margin:'0 auto',display:'block',marginBottom:16 }} />
            <p style={{ fontSize:11,color:'#888',marginBottom:16,wordBreak:'break-all' }}>{menuUrl}</p>
            <button onClick={() => { navigator.clipboard?.writeText(menuUrl); toast.success('Link kopiert!') }}
              style={{ width:'100%',background:ac,color:'#fff',border:'none',borderRadius:12,padding:'12px',fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif',marginBottom:8 }}>
              🔗 Link kopieren
            </button>
            <button onClick={() => setShowQR(false)} style={{ width:'100%',background:'rgba(0,0,0,0.06)',border:'none',borderRadius:12,padding:'12px',fontSize:14,cursor:'pointer',fontFamily:'DM Sans,sans-serif',color:'#18160f' }}>Schließen</button>
          </div>
        </div>
      )}
    </div>
  )
}

function MenuItem({ item, ac, onClick }) {
  return (
    <div onClick={onClick} style={{ background:'#fff',borderRadius:14,padding:14,marginBottom:10,display:'flex',gap:12,cursor:'pointer',boxShadow:'0 1px 4px rgba(0,0,0,0.06)',transition:'transform 0.1s' }}
      onMouseEnter={e=>e.currentTarget.style.transform='scale(1.005)'}
      onMouseLeave={e=>e.currentTarget.style.transform='scale(1)'}>
      {item.image_url ? (
        <img src={item.image_url} style={{ width:72,height:72,borderRadius:10,objectFit:'cover',flexShrink:0 }} />
      ) : (
        <div style={{ width:72,height:72,borderRadius:10,background:'#f0ece6',display:'flex',alignItems:'center',justifyContent:'center',fontSize:28,flexShrink:0 }}>🍽️</div>
      )}
      <div style={{ flex:1,minWidth:0 }}>
        <div style={{ fontSize:15,fontWeight:600,color:'#18160f',marginBottom:4 }}>{item.name}</div>
        {item.description && <div style={{ fontSize:12,color:'#6b6560',lineHeight:1.4,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',marginBottom:4 }}>{item.description}</div>}
        {(item.allergens||[]).length > 0 && <div style={{ fontSize:11,color:'#888' }}>{item.allergens.slice(0,3).join(', ')}{item.allergens.length>3?'…':''}</div>}
      </div>
      <div style={{ flexShrink:0,textAlign:'right' }}>
        <div style={{ fontSize:16,fontWeight:700,color:ac }}>{(item.price||0).toFixed(2).replace('.',',')} €</div>
        <div style={{ fontSize:11,color:'rgba(0,0,0,0.3)',marginTop:4 }}>Details →</div>
      </div>
    </div>
  )
}
