import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getShopCategories, getShopProducts, createShopOrder } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => `€ ${Number(n).toFixed(2)}`

export default function ShopApp() {
  const { tenant, loading } = useTenant()
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [cart, setCart] = useState({})
  const [activeCat, setActiveCat] = useState('all')
  const [screen, setScreen] = useState('shop') // shop | cart | checkout | done
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState({ name:'', email:'', phone:'', street:'', zip:'', city:'' })
  const [placing, setPlacing] = useState(false)
  const [lastOrder, setLastOrder] = useState(null)
  const [errors, setErrors] = useState({})
  const accent = tenant?.primary_color || '#e8420a'

  useEffect(() => {
    if (!tenant?.id) return
    Promise.all([getShopCategories(tenant.id), getShopProducts(tenant.id)])
      .then(([c, p]) => { setCategories(c); setProducts(p.filter(x => x.is_available !== false)) })
  }, [tenant?.id])

  const setQty = (id, d) => setCart(prev => {
    const n = { ...prev, [id]: (prev[id] || 0) + d }
    if (n[id] <= 0) delete n[id]
    return n
  })

  const cartItems = Object.entries(cart).map(([id, qty]) => {
    const p = products.find(x => x.id === id)
    return p ? { ...p, qty } : null
  }).filter(Boolean)

  const subtotal = cartItems.reduce((s, i) => s + i.price * i.qty, 0)
  const cartCount = Object.values(cart).reduce((s, q) => s + q, 0)
  const filtered = products.filter(p => activeCat === 'all' || p.category_id === activeCat)

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Name erforderlich'
    if (!form.email.includes('@')) e.email = 'Gültige E-Mail'
    if (!form.street.trim()) e.street = 'Straße erforderlich'
    if (!/^\d{5}$/.test(form.zip)) e.zip = '5-stellige PLZ'
    if (!form.city.trim()) e.city = 'Stadt erforderlich'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleOrder = async () => {
    if (!validate()) { toast.error('Bitte alle Felder ausfüllen'); return }
    setPlacing(true)
    try {
      const order = await createShopOrder({
        tenant_id: tenant.id,
        customer_name: form.name.trim(),
        customer_email: form.email.trim().toLowerCase(),
        customer_phone: form.phone.trim() || null,
        shipping_address: { street: form.street.trim(), zip: form.zip.trim(), city: form.city.trim() },
        items: cartItems.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
        subtotal, shipping_fee: 0, total: subtotal, status: 'pending',
      })

      // Echte Stripe Zahlung via Hosted Checkout
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
        const scRes = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
          body: JSON.stringify({
            amount_cents: Math.round(subtotal * 100),
            email: form.email.trim().toLowerCase(),
            description: `Shop-Bestellung #${order?.order_number}`,
            slug: tenant.id,
          })
        })
        const sc = await scRes.json()
        if (sc.url) {
          // Echter Redirect zu Stripe → Karte eingeben → zurück zur App
          window.location.href = sc.url
          return // Nicht weiter - Stripe übernimmt
        }
      } catch {} // Weiter ohne Online-Zahlung

      setLastOrder(order)
      setCart({})
      setScreen('done')
    } catch (e) { toast.error(e.message) }
    setPlacing(false)
  }

  const ac = accent
  const inp = (k) => ({
    width:'100%', background:'#fff', border:`1.5px solid ${errors[k]?'#f04040':'rgba(0,0,0,0.1)'}`,
    borderRadius:12, padding:'11px 14px', fontSize:13, fontFamily:'DM Sans,sans-serif', outline:'none'
  })

  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee' }}>
      <div style={{ width:28, height:28, border:`3px solid ${ac}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
    </div>
  )

  return (
    <div style={{ maxWidth:430, margin:'0 auto', minHeight:'100vh', fontFamily:'DM Sans,sans-serif', background:'#f5f2ee' }}>
      <Toaster position="bottom-center" />
      <style>{'@keyframes spin{to{transform:rotate(360deg)}} @keyframes up{from{transform:translateY(10px);opacity:0}to{transform:translateY(0);opacity:1}}'}</style>

      {/* Header */}
      <div style={{ background:'#1c1b18', color:'#fff', padding:'20px', display:'flex', alignItems:'center', gap:12, position:'sticky', top:0, zIndex:100 }}>
        {screen !== 'shop' && <button onClick={() => setScreen(screen==='done'?'shop':'shop')} style={{ background:'rgba(255,255,255,0.1)', border:'none', borderRadius:'50%', width:36, height:36, color:'#fff', fontSize:18, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>←</button>}
        {tenant?.logo_url && <img src={tenant.logo_url} style={{ width:40, height:40, borderRadius:10, objectFit:'cover', flexShrink:0 }} />}
        <div style={{ flex:1 }}>
          <h1 style={{ fontSize:17, fontWeight:800, margin:0 }}>{tenant?.name}</h1>
          <div style={{ fontSize:11, color:'rgba(255,255,255,0.4)', marginTop:1 }}>Online-Shop</div>
        </div>
        {cartCount > 0 && screen === 'shop' && (
          <div onClick={() => setScreen('cart')} style={{ background:ac, borderRadius:20, padding:'7px 14px', display:'flex', alignItems:'center', gap:6, cursor:'pointer' }}>
            <span>🛒</span><span style={{ fontWeight:700 }}>{cartCount}</span>
          </div>
        )}
      </div>

      {/* SHOP */}
      {screen === 'shop' && (
        <>
          {/* Kategorien */}
          <div style={{ padding:'12px 16px 4px', overflowX:'auto', display:'flex', gap:6, scrollbarWidth:'none' }}>
            {[{id:'all', name:'Alle'}, ...categories].map(c => (
              <button key={c.id} onClick={() => setActiveCat(c.id)}
                style={{ flexShrink:0, padding:'7px 16px', borderRadius:20, border:'1.5px solid', cursor:'pointer', fontSize:13, fontFamily:'DM Sans,sans-serif', fontWeight:500, background:activeCat===c.id?ac:'transparent', borderColor:activeCat===c.id?ac:'rgba(0,0,0,0.12)', color:activeCat===c.id?'#fff':'#6b6560' }}>
                {c.name}
              </button>
            ))}
          </div>

          {/* Produkte Grid */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, padding:16, paddingBottom:100 }}>
            {filtered.length === 0 ? (
              <div style={{ gridColumn:'1/-1', textAlign:'center', padding:60, color:'#b0aaa3' }}>
                <div style={{ fontSize:48, marginBottom:14 }}>📦</div>
                Noch keine Produkte
              </div>
            ) : filtered.map(p => {
              const qty = cart[p.id] || 0
              const lowStock = p.stock !== null && p.stock <= 5 && p.stock > 0
              const outOfStock = p.stock !== null && p.stock <= 0
              const hasDiscount = p.compare_price && p.compare_price > p.price
              const discountPct = hasDiscount ? Math.round((1 - p.price/p.compare_price)*100) : 0

              return (
                <div key={p.id} style={{ background:'#fff', borderRadius:16, overflow:'hidden', boxShadow:'0 1px 4px rgba(0,0,0,0.06)', position:'relative', opacity:outOfStock?0.6:1 }}>
                  {/* Sale Badge */}
                  {hasDiscount && !outOfStock && (
                    <div style={{ position:'absolute', top:8, left:8, background:ac, color:'#fff', fontSize:10, fontWeight:700, padding:'3px 7px', borderRadius:20, zIndex:5 }}>
                      -{discountPct}%
                    </div>
                  )}
                  {outOfStock && (
                    <div style={{ position:'absolute', top:8, left:8, background:'rgba(0,0,0,0.6)', color:'#fff', fontSize:10, fontWeight:700, padding:'3px 7px', borderRadius:20, zIndex:5 }}>
                      Ausverkauft
                    </div>
                  )}

                  {/* Bild */}
                  <div onClick={() => !outOfStock && setDetail(p)}
                    style={{ height:150, background:'#f0ece6', display:'flex', alignItems:'center', justifyContent:'center', fontSize:48, overflow:'hidden', cursor:outOfStock?'default':'pointer' }}>
                    {p.image_url ? <img src={p.image_url} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : '📦'}
                  </div>

                  <div style={{ padding:12 }}>
                    <div onClick={() => !outOfStock && setDetail(p)} style={{ fontSize:13, fontWeight:600, marginBottom:2, cursor:outOfStock?'default':'pointer', lineHeight:1.3 }}>{p.name}</div>
                    {p.description && <div style={{ fontSize:11, color:'#888', marginBottom:4, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', lineHeight:1.4 }}>{p.description}</div>}

                    {/* Lagerbestand */}
                    {lowStock && <div style={{ fontSize:10, color:'#f0a500', marginBottom:4, fontWeight:600 }}>⚠️ Nur noch {p.stock} auf Lager</div>}

                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:6 }}>
                      <div>
                        <div style={{ fontSize:15, fontWeight:700, color:ac }}>{fmt(p.price)}</div>
                        {hasDiscount && <div style={{ fontSize:11, color:'#b0aaa3', textDecoration:'line-through' }}>{fmt(p.compare_price)}</div>}
                      </div>
                      {!outOfStock && (
                        qty > 0 ? (
                          <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                            <button onClick={() => setQty(p.id, -1)} style={{ width:28, height:28, borderRadius:'50%', border:`1px solid ${ac}`, background:'transparent', color:ac, fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>−</button>
                            <span style={{ fontSize:13, fontWeight:700, minWidth:14, textAlign:'center' }}>{qty}</span>
                            <button onClick={() => setQty(p.id, 1)} disabled={p.stock !== null && qty >= p.stock} style={{ width:28, height:28, borderRadius:'50%', border:'none', background:ac, color:'#fff', fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', opacity:p.stock!==null&&qty>=p.stock?0.4:1 }}>+</button>
                          </div>
                        ) : (
                          <button onClick={() => setQty(p.id, 1)} style={{ width:30, height:30, borderRadius:'50%', border:'none', background:ac, color:'#fff', fontSize:17, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>+</button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Cart Bar */}
          {cartCount > 0 && (
            <div onClick={() => setScreen('cart')} style={{ position:'fixed', bottom:16, left:'50%', transform:'translateX(-50%)', width:'calc(100% - 32px)', maxWidth:398, background:'#1c1b18', borderRadius:14, padding:'13px 18px', display:'flex', alignItems:'center', justifyContent:'space-between', boxShadow:'0 8px 32px rgba(0,0,0,0.25)', cursor:'pointer', zIndex:100, animation:'up 0.3s ease' }}>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <div style={{ background:ac, width:24, height:24, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#fff' }}>{cartCount}</div>
                <span style={{ fontSize:13, color:'rgba(255,255,255,0.5)' }}>{cartCount} Artikel</span>
              </div>
              <span style={{ color:'#fff', fontSize:15, fontWeight:700 }}>{fmt(subtotal)}</span>
              <div style={{ background:ac, borderRadius:9, padding:'6px 14px', fontSize:13, fontWeight:600, color:'#fff' }}>Zur Kasse →</div>
            </div>
          )}
        </>
      )}

      {/* PRODUKT DETAIL */}
      {detail && (
        <div onClick={e => e.target === e.currentTarget && setDetail(null)}
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:200, display:'flex', alignItems:'flex-end' }}>
          <div style={{ background:'#fff', borderRadius:'20px 20px 0 0', width:'100%', maxHeight:'85vh', overflowY:'auto' }}>
            {detail.image_url && (
              <div style={{ height:240, overflow:'hidden' }}>
                <img src={detail.image_url} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
              </div>
            )}
            <div style={{ padding:24 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:8 }}>
                <h2 style={{ fontSize:22, fontWeight:800, margin:0, flex:1, marginRight:12 }}>{detail.name}</h2>
                <div style={{ textAlign:'right', flexShrink:0 }}>
                  <div style={{ fontSize:22, fontWeight:800, color:ac }}>{fmt(detail.price)}</div>
                  {detail.compare_price > detail.price && (
                    <div style={{ fontSize:13, color:'#b0aaa3', textDecoration:'line-through' }}>{fmt(detail.compare_price)}</div>
                  )}
                </div>
              </div>
              {detail.description && <p style={{ fontSize:14, color:'#6b6560', lineHeight:1.7, marginBottom:20 }}>{detail.description}</p>}
              {detail.stock !== null && (
                <div style={{ background:detail.stock<=5?'rgba(240,165,0,0.1)':'rgba(62,207,142,0.1)', borderRadius:10, padding:'8px 14px', fontSize:13, color:detail.stock<=5?'#b45309':'#059669', marginBottom:16 }}>
                  {detail.stock <= 0 ? '❌ Ausverkauft' : detail.stock <= 5 ? `⚠️ Nur noch ${detail.stock} auf Lager` : `✅ ${detail.stock} auf Lager`}
                </div>
              )}
              <div style={{ display:'flex', gap:12, marginBottom:16 }}>
                {(cart[detail.id] || 0) > 0 ? (
                  <>
                    <div style={{ display:'flex', alignItems:'center', gap:12, flex:1, justifyContent:'center', background:'#f5f2ee', borderRadius:12, padding:'12px' }}>
                      <button onClick={() => setQty(detail.id, -1)} style={{ width:36, height:36, borderRadius:'50%', border:`1.5px solid ${ac}`, background:'transparent', color:ac, fontSize:20, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:600 }}>−</button>
                      <span style={{ fontSize:18, fontWeight:700 }}>{cart[detail.id]}</span>
                      <button onClick={() => setQty(detail.id, 1)} style={{ width:36, height:36, borderRadius:'50%', border:'none', background:ac, color:'#fff', fontSize:20, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:600 }}>+</button>
                    </div>
                    <button onClick={() => { setDetail(null); setScreen('cart') }}
                      style={{ flex:1, background:'#1c1b18', color:'#fff', border:'none', borderRadius:12, fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                      Zur Kasse →
                    </button>
                  </>
                ) : (
                  <button onClick={() => setQty(detail.id, 1)} disabled={detail.stock === 0}
                    style={{ width:'100%', background:detail.stock===0?'#d0ccc8':ac, color:'#fff', border:'none', borderRadius:14, padding:'15px', fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
                    {detail.stock === 0 ? 'Ausverkauft' : 'In den Warenkorb'}
                  </button>
                )}
              </div>
              <button onClick={() => setDetail(null)} style={{ width:'100%', background:'none', border:'none', padding:'12px 0', fontSize:13, color:'#b0aaa3', cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Schließen</button>
            </div>
          </div>
        </div>
      )}

      {/* WARENKORB */}
      {screen === 'cart' && (
        <div style={{ padding:16, paddingBottom:120 }}>
          <h2 style={{ fontSize:18, fontWeight:700, marginBottom:16 }}>Warenkorb</h2>
          {cartItems.map(i => (
            <div key={i.id} style={{ background:'#fff', borderRadius:14, padding:14, marginBottom:10, display:'flex', gap:12, alignItems:'center', boxShadow:'0 1px 4px rgba(0,0,0,0.05)' }}>
              <div style={{ width:54, height:54, borderRadius:10, background:'#f0ece6', display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, flexShrink:0, overflow:'hidden' }}>
                {i.image_url ? <img src={i.image_url} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : '📦'}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14, fontWeight:600 }}>{i.name}</div>
                <div style={{ fontSize:13, color:ac, fontWeight:600 }}>{fmt(i.price * i.qty)}</div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <button onClick={() => setQty(i.id, -1)} style={{ width:30, height:30, borderRadius:'50%', border:`1px solid ${ac}`, background:'transparent', color:ac, fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>−</button>
                <span style={{ fontWeight:700, minWidth:16, textAlign:'center' }}>{i.qty}</span>
                <button onClick={() => setQty(i.id, 1)} style={{ width:30, height:30, borderRadius:'50%', border:'none', background:ac, color:'#fff', fontSize:16, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>+</button>
              </div>
            </div>
          ))}
          <div style={{ background:'#fff', borderRadius:14, padding:16, boxShadow:'0 1px 4px rgba(0,0,0,0.05)', marginBottom:16 }}>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#6b6560', padding:'4px 0' }}><span>Zwischensumme</span><span>{fmt(subtotal)}</span></div>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#6b6560', padding:'4px 0' }}><span>Versand</span><span style={{ color:'#059669' }}>Kostenlos</span></div>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:16, fontWeight:700, padding:'10px 0 4px', borderTop:'1px solid rgba(0,0,0,0.05)', marginTop:6 }}><span>Gesamt</span><span style={{ color:ac }}>{fmt(subtotal)}</span></div>
          </div>
          <button onClick={() => setScreen('checkout')} style={{ width:'100%', background:ac, color:'#fff', border:'none', borderRadius:14, padding:'15px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
            Zur Kasse → {fmt(subtotal)}
          </button>
        </div>
      )}

      {/* CHECKOUT */}
      {screen === 'checkout' && (
        <div style={{ padding:16, paddingBottom:120 }}>
          <h2 style={{ fontSize:18, fontWeight:700, marginBottom:4 }}>Lieferadresse</h2>
          <p style={{ fontSize:13, color:'#888', marginBottom:20 }}>Versandkostenfrei · Kostenlose Rückgabe</p>

          {[['name','Vor- und Nachname *','Max Mustermann','text'],
            ['email','E-Mail *','max@gmail.com','email'],
            ['phone','Telefon','0711 …','tel'],
            ['street','Straße & Hausnummer *','Musterstraße 1','text'],
            ['zip','PLZ *','70173','text'],
            ['city','Stadt *','Stuttgart','text']
          ].map(([k, l, p, t]) => (
            <div key={k} style={{ marginBottom:14 }}>
              <div style={{ fontSize:12, color:'#6b6560', marginBottom:5 }}>{l}</div>
              <input type={t} value={form[k]} onChange={e => { setForm(prev=>({...prev,[k]:e.target.value})); setErrors(prev=>({...prev,[k]:''})) }} placeholder={p} style={inp(k)} />
              {errors[k] && <div style={{ fontSize:11, color:'#f04040', marginTop:3 }}>{errors[k]}</div>}
            </div>
          ))}

          <div style={{ background:'#fff', borderRadius:14, padding:16, boxShadow:'0 1px 4px rgba(0,0,0,0.05)', marginBottom:20 }}>
            <div style={{ fontSize:13, fontWeight:600, marginBottom:10 }}>Zusammenfassung</div>
            {cartItems.map(i => (
              <div key={i.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, color:'#6b6560', padding:'3px 0' }}>
                <span>{i.name} ×{i.qty}</span><span>{fmt(i.price*i.qty)}</span>
              </div>
            ))}
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:15, fontWeight:700, marginTop:10, paddingTop:10, borderTop:'1px solid rgba(0,0,0,0.06)' }}>
              <span>Gesamt</span><span style={{ color:ac }}>{fmt(subtotal)}</span>
            </div>
          </div>

          <button onClick={handleOrder} disabled={placing}
            style={{ width:'100%', background:placing?'#d0ccc8':ac, color:'#fff', border:'none', borderRadius:14, padding:'15px', fontSize:15, fontWeight:700, cursor:placing?'not-allowed':'pointer', fontFamily:'DM Sans,sans-serif' }}>
            {placing ? 'Wird aufgegeben…' : `✓ Jetzt bestellen · ${fmt(subtotal)}`}
          </button>
        </div>
      )}

      {/* BESTÄTIGUNG */}
      {screen === 'done' && (
        <div style={{ padding:24, textAlign:'center', paddingTop:60 }}>
          <div style={{ fontSize:72, marginBottom:20 }}>📦</div>
          <h2 style={{ fontSize:24, fontWeight:800, marginBottom:8 }}>Bestellung erhalten!</h2>
          <p style={{ fontSize:14, color:'#6b6560', lineHeight:1.7, marginBottom:28 }}>
            Bestätigung an {form.email}<br />
            {lastOrder && <span style={{ fontWeight:600, color:'#18160f' }}>Bestellung #{lastOrder.order_number}</span>}
          </p>

          {/* Bestellübersicht */}
          {lastOrder && (
            <div style={{ background:'#fff', borderRadius:16, padding:20, marginBottom:24, textAlign:'left', boxShadow:'0 2px 12px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize:13, fontWeight:600, color:'#6b6560', marginBottom:12 }}>DEINE BESTELLUNG</div>
              {(lastOrder.items || cartItems).map((i, idx) => (
                <div key={idx} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'4px 0', borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                  <span style={{ color:'#6b6560' }}>{i.name} ×{i.qty}</span>
                  <span style={{ fontWeight:500 }}>{fmt(i.price*i.qty)}</span>
                </div>
              ))}
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:15, fontWeight:700, marginTop:10, paddingTop:10, borderTop:'2px solid rgba(0,0,0,0.06)' }}>
                <span>Gesamt bezahlt</span><span style={{ color:ac }}>{fmt(subtotal)}</span>
              </div>
            </div>
          )}

          <button onClick={() => { setScreen('shop'); setLastOrder(null); setForm({ name:'', email:'', phone:'', street:'', zip:'', city:'' }) }}
            style={{ background:ac, color:'#fff', border:'none', borderRadius:14, padding:'14px 32px', fontSize:15, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
            Weiter shoppen
          </button>
        </div>
      )}
    </div>
  )
}
