import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import {
  getMenu, getCategories, getOpeningHours, createOrder,
  validatePromoCode, usePromoCode, validateZipRadius,
  subscribeOrder, subscribeDriver, createReview
} from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'

const fmt = n => `€ ${Number(n).toFixed(2)}`
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
const isPhone = v => /^[\+\d][\d\s\-\(\)]{6,}$/.test(v.trim())
const isZip   = v => /^\d{5}$/.test(v.trim())
const isStreet= v => v.trim().length >= 5 && /\d/.test(v)

export default function CustomerApp() {
  const { tenant, loading: tl, error: te } = useTenant()
  const [menu, setMenu]         = useState([])
  const [cats, setCats]         = useState([])
  const [hours, setHours]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [screen, setScreen]     = useState('menu') // menu | cart | checkout | tracking | review
  const [cart, setCart]         = useState({})
  const [activeCat, setActiveCat] = useState('all')
  const [search, setSearch]     = useState('')
  const [promo, setPromo]       = useState(null)
  const [order, setOrder]       = useState(null)
  const [tracked, setTracked]   = useState(null)
  const [driverPos, setDriverPos] = useState(null)
  const [placing, setPlacing]   = useState(false)
  const [itemModal, setItemModal] = useState(null)
  const [form, setForm] = useState({ name:'', email:'', phone:'', street:'', zip:'', city:'', notes:'', payment:'cash' })
  const [errors, setErrors] = useState({})

  const ac = tenant?.primary_color || '#e8420a'
  const tid = tenant?.id
  const s = tenant?.settings || {}

  useEffect(() => {
    if (!tid) return
    Promise.all([getMenu(tid), getCategories(tid), getOpeningHours(tid)])
      .then(([m, c, h]) => { setMenu(m); setCats(c); setHours(h) })
      .finally(() => setLoading(false))
  }, [tid])

  useEffect(() => {
    if (!order?.id) return
    const sub = subscribeOrder(order.id, upd => {
      setTracked(upd)
      if (upd.status === 'delivered') { toast.success('🎉 Geliefert!'); setTimeout(() => setScreen('review'), 2000) }
    })
    return () => sub.unsubscribe()
  }, [order?.id])

  useEffect(() => {
    if (!tracked?.driver_id || !['picked_up','delivering'].includes(tracked?.status)) return
    const sub = subscribeDriver(tracked.driver_id, d => {
      if (d.current_lat) setDriverPos({ lat: d.current_lat, lng: d.current_lng })
    })
    return () => sub.unsubscribe()
  }, [tracked?.driver_id, tracked?.status])

  const setQty = (id, d) => setCart(prev => {
    const n = { ...prev, [id]: (prev[id] || 0) + d }
    if (n[id] <= 0) delete n[id]
    return n
  })

  const cartItems = Object.entries(cart).map(([id, qty]) => {
    const item = menu.find(i => i.id === id)
    return item ? { ...item, qty } : null
  }).filter(Boolean)

  const subtotal    = cartItems.reduce((s, i) => s + i.price * i.qty, 0)
  const minOrder    = Number(s.min_order || 12)
  const freeFrom    = Number(s.free_delivery_from || 25)
  const baseDelivery= Number(s.delivery_fee || 2.50)
  const deliveryFee = subtotal >= freeFrom ? 0 : baseDelivery
  const discount    = promo?.discount || 0
  const total       = Math.max(0, subtotal + deliveryFee - discount)
  const cartCount   = Object.values(cart).reduce((s, q) => s + q, 0)

  // Öffnungszeiten
  const now = new Date()
  const todayH = hours.find(h => h.day_of_week === (now.getDay() + 6) % 7)
  const isOpen = (() => {
    if (!todayH?.is_open) return false
    const [oh, om] = (todayH.open_time || '11:00').split(':').map(Number)
    const [ch, cm] = (todayH.close_time || '22:00').split(':').map(Number)
    const cur = now.getHours() * 60 + now.getMinutes()
    return cur >= oh * 60 + om && cur < ch * 60 + cm
  })()

  const validate = () => {
    const e = {}
    if (form.name.trim().length < 2) e.name = 'Vor- und Nachname eingeben'
    if (!isEmail(form.email))         e.email = 'Gültige E-Mail erforderlich'
    if (!isPhone(form.phone))         e.phone = 'Gültige Telefonnummer'
    if (!isStreet(form.street))       e.street = 'Straße und Hausnummer'
    if (!isZip(form.zip))             e.zip = '5-stellige PLZ'
    if (!form.city.trim())            e.city = 'Stadt eingeben'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const placeOrder = async () => {
    if (!validate()) { toast.error('Bitte alle Felder ausfüllen'); return }
    if (subtotal < minOrder) { toast.error(`Mindestbestellwert ${fmt(minOrder)}`); return }
    const radiusCheck = await validateZipRadius(tid, form.zip)
    if (!radiusCheck.valid) { toast.error(radiusCheck.message, { duration: 6000 }); return }
    setPlacing(true)
    try {
      const created = await createOrder({
        tenant_id: tid,
        customer_name: form.name.trim(),
        customer_email: form.email.trim().toLowerCase(),
        customer_phone: form.phone.trim(),
        delivery_street: form.street.trim(),
        delivery_zip: form.zip.trim(),
        delivery_city: form.city.trim(),
        delivery_notes: form.notes.trim() || null,
        items: cartItems.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
        subtotal, delivery_fee: deliveryFee, discount, total,
        payment_method: form.payment,
        promo_code: promo?.promo?.code || null,
        estimated_minutes: Number(s.avg_delivery_minutes || 30),
        status: 'pending',
      })
      if (promo?.promo?.id) await usePromoCode(promo.promo.id)
      setOrder(created); setTracked(created)
      setCart({}); setPromo(null)
      // Online-Zahlung starten wenn Karte gewählt
      if (form.payment === 'card') {
        await initiateStripePayment(tid, created.id, total, form.email)
        // initiateStripePayment redirectet zu Stripe → kehrt nicht zurück wenn erfolgreich
        return
      }
      setScreen('tracking')
      toast.success('Bestellung aufgegeben! 🎉')
    } catch (e) { toast.error(e.message || 'Fehler beim Bestellen') }
    setPlacing(false)
  }

  const filtered = menu.filter(i =>
    (activeCat === 'all' || i.category_id === activeCat) &&
    i.name.toLowerCase().includes(search.toLowerCase()) &&
    i.is_available
  )
  const grouped = {}
  filtered.forEach(item => {
    const k = item.menu_categories?.name || 'Sonstiges'
    if (!grouped[k]) grouped[k] = []
    grouped[k].push(item)
  })

  if (tl || loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee' }}>
      <div style={{ width:30, height:30, border:`3px solid ${ac}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
    </div>
  )

  if (te || !tenant) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee', textAlign:'center', padding:32, fontFamily:'DM Sans,sans-serif' }}>
      <div>
        <div style={{ fontSize:56, marginBottom:14 }}>🍽️</div>
        <div style={{ fontSize:18, fontWeight:700, marginBottom:6 }}>App nicht gefunden</div>
        <div style={{ fontSize:14, color:'#888' }}>Diese App existiert nicht oder ist nicht aktiv.</div>
      </div>
    </div>
  )

  // CSS Variablen dynamisch setzen
  const CSS = `
    :root { --ac: ${ac}; --ac12: ${ac}20; --ac33: ${ac}55; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #f5f2ee; font-family: 'DM Sans', sans-serif; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes up { from { transform: translateY(16px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    input, textarea, select, button { font-family: 'DM Sans', sans-serif; }
    ::-webkit-scrollbar { width: 3px; }
    ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 3px; }
  `

  return (
    <div style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', background: '#f5f2ee', position: 'relative' }}>
      <style>{CSS}</style>
      <Toaster position="bottom-center" toastOptions={{ style: { fontFamily: 'DM Sans,sans-serif', fontSize: 13 } }} />

      {/* ── MENU ── */}
      {screen === 'menu' && (
        <>
          {/* Hero Header */}
          <div style={{ background: '#1c1b18', color: '#fff', padding: '20px 20px 22px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -60, right: -60, width: 200, height: 200, background: ac, borderRadius: '50%', opacity: 0.07 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
              {tenant.logo_url
                ? <img src={tenant.logo_url} style={{ width: 50, height: 50, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
                : <div style={{ width: 50, height: 50, borderRadius: 12, background: `${ac}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>🍽️</div>
              }
              <div>
                <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-0.02em' }}>{tenant.name}</div>
                {tenant.city && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 1 }}>📍 {tenant.city}</div>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ background: isOpen ? 'rgba(62,207,142,0.15)' : 'rgba(240,64,64,0.15)', color: isOpen ? '#3ecf8e' : '#f04040', fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 20 }}>
                {isOpen ? `● Geöffnet bis ${(todayH?.close_time || '22:00').slice(0, 5)}` : '● Geschlossen'}
              </span>
              <span style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.65)', fontSize: 11, padding: '4px 10px', borderRadius: 20 }}>
                🛵 ~{s.avg_delivery_minutes || 30} Min
              </span>
              <span style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.65)', fontSize: 11, padding: '4px 10px', borderRadius: 20 }}>
                {deliveryFee === 0 && subtotal > 0 ? '🎉 Kostenlose Lieferung' : `Lieferung ${fmt(baseDelivery)}`}
              </span>
            </div>
          </div>

          {/* Search */}
          <div style={{ margin: '-14px 16px 0', position: 'relative', zIndex: 10 }}>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Gericht suchen…"
              style={{ width: '100%', background: '#fff', border: 'none', borderRadius: 12, padding: '12px 16px 12px 42px', fontSize: 14, boxShadow: '0 2px 16px rgba(0,0,0,0.1)', outline: 'none' }} />
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 15 }}>🔍</span>
          </div>

          {/* Categories */}
          <div style={{ padding: '16px 16px 4px', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {[{ id: 'all', name: 'Alle' }, ...cats].map(c => (
              <button key={c.id} onClick={() => setActiveCat(c.id)}
                style={{ flexShrink: 0, padding: '7px 16px', borderRadius: 20, border: `1.5px solid ${activeCat === c.id ? ac : 'rgba(0,0,0,0.12)'}`, background: activeCat === c.id ? ac : 'transparent', color: activeCat === c.id ? '#fff' : '#6b6560', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
                {c.name}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 11, color: '#b0aaa3', textAlign: 'center', padding: '2px 16px 6px' }}>
            Mind. {fmt(minOrder)} · Ab {fmt(freeFrom)} kostenlose Lieferung
          </div>

          {/* Menu Items */}
          <div style={{ padding: '4px 16px 120px' }}>
            {Object.keys(grouped).length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, color: '#b0aaa3', fontSize: 14 }}>
                {menu.length === 0 ? 'Speisekarte wird geladen…' : 'Keine Gerichte gefunden'}
              </div>
            ) : Object.entries(grouped).map(([cat, items]) => (
              <div key={cat}>
                <div style={{ fontSize: 16, fontWeight: 700, margin: '18px 0 10px', color: '#18160f' }}>{cat}</div>
                {items.map(item => {
                  const qty = cart[item.id] || 0
                  return (
                    <div key={item.id} onClick={() => setItemModal(item)}
                      style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, display: 'flex', gap: 12, alignItems: 'center', border: `2px solid ${qty > 0 ? ac + '55' : 'transparent'}`, boxShadow: '0 1px 4px rgba(0,0,0,0.05)', cursor: 'pointer' }}>
                      <div style={{ width: 70, height: 70, borderRadius: 10, background: '#f0ece6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, flexShrink: 0, overflow: 'hidden' }}>
                        {item.image_url ? <img src={item.image_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🍽️'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>{item.name}</div>
                        {item.description && <div style={{ fontSize: 12, color: '#6b6560', lineHeight: 1.4, marginBottom: 4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{item.description}</div>}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: ac }}>{fmt(item.price)}</div>
                          {qty > 0 ? (
                            <div onClick={e => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <button onClick={() => setQty(item.id, -1)} style={{ width: 30, height: 30, borderRadius: '50%', border: `1.5px solid ${ac}`, background: 'transparent', color: ac, fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>−</button>
                              <span style={{ fontSize: 14, fontWeight: 700, minWidth: 16, textAlign: 'center' }}>{qty}</span>
                              <button onClick={() => setQty(item.id, 1)} style={{ width: 30, height: 30, borderRadius: '50%', border: 'none', background: ac, color: '#fff', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>+</button>
                            </div>
                          ) : (
                            <button onClick={e => { e.stopPropagation(); setQty(item.id, 1) }} style={{ width: 30, height: 30, borderRadius: '50%', border: 'none', background: ac, color: '#fff', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>+</button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          {/* Cart Bar */}
          {cartCount > 0 && (
            <div onClick={() => setScreen('cart')} style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', width: 'calc(100% - 32px)', maxWidth: 398, background: '#1c1b18', borderRadius: 14, padding: '13px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 8px 32px rgba(0,0,0,0.25)', cursor: 'pointer', zIndex: 100, animation: 'up 0.3s ease' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ background: ac, width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff' }}>{cartCount}</div>
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{cartCount} Artikel</span>
              </div>
              <span style={{ color: '#fff', fontSize: 15, fontWeight: 700 }}>{fmt(subtotal)}</span>
              <div style={{ background: ac, borderRadius: 9, padding: '6px 14px', fontSize: 13, fontWeight: 600, color: '#fff' }}>Warenkorb →</div>
            </div>
          )}

          {/* Item Modal */}
          {itemModal && (
            <div onClick={e => e.target === e.currentTarget && setItemModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ background: '#fff', borderRadius: '18px 18px 0 0', width: '100%', maxHeight: '85vh', overflowY: 'auto' }}>
                <div style={{ height: 200, background: '#f0ece6', borderRadius: '18px 18px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 64, overflow: 'hidden' }}>
                  {itemModal.image_url ? <img src={itemModal.image_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🍽️'}
                </div>
                <div style={{ padding: 22 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>{itemModal.name}</div>
                  {itemModal.description && <div style={{ fontSize: 14, color: '#6b6560', lineHeight: 1.5, marginBottom: 10 }}>{itemModal.description}</div>}
                  {(itemModal.allergens || []).length > 0 && <div style={{ fontSize: 12, color: '#b0aaa3', marginBottom: 12 }}>Allergene: {itemModal.allergens.join(', ')}</div>}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
                    <div style={{ fontSize: 22, fontWeight: 700 }}>{fmt(itemModal.price)}</div>
                    {(cart[itemModal.id] || 0) > 0 ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
                        <button onClick={() => setQty(itemModal.id, -1)} style={{ width: 36, height: 36, borderRadius: '50%', border: `1.5px solid ${ac}`, background: 'transparent', color: ac, fontSize: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>−</button>
                        <span style={{ fontSize: 18, fontWeight: 700 }}>{cart[itemModal.id]}</span>
                        <button onClick={() => setQty(itemModal.id, 1)} style={{ width: 36, height: 36, borderRadius: '50%', border: 'none', background: ac, color: '#fff', fontSize: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>+</button>
                      </div>
                    ) : (
                      <button onClick={() => setQty(itemModal.id, 1)} style={{ flex: 1, background: ac, color: '#fff', border: 'none', borderRadius: 12, padding: '13px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>In den Warenkorb</button>
                    )}
                  </div>
                  <button onClick={() => setItemModal(null)} style={{ width: '100%', background: 'none', border: 'none', padding: '12px 0 2px', fontSize: 13, color: '#b0aaa3', cursor: 'pointer' }}>Schließen</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── CART ── */}
      {screen === 'cart' && <CartScreen {...{ cartItems, subtotal, deliveryFee, freeFrom, minOrder, discount, total, isOpen, promo, setPromo, tid, ac, setQty, onBack: () => setScreen('menu'), onCheckout: () => setScreen('checkout') }} />}

      {/* ── CHECKOUT ── */}
      {screen === 'checkout' && <CheckoutScreen {...{ form, setForm, errors, setErrors, cartItems, subtotal, deliveryFee, discount, total, placing, ac, onBack: () => setScreen('cart'), onPlace: placeOrder }} />}

      {/* ── TRACKING ── */}
      {screen === 'tracking' && <TrackingScreen {...{ order: tracked || order, ac, driverPos, s, onBack: () => setScreen('menu') }} />}

      {/* ── REVIEW ── */}
      {screen === 'review' && <ReviewScreen order={order} tid={tid} tenantName={tenant.name} ac={ac} onDone={() => setScreen('menu')} />}
    </div>
  )
}

function CartScreen({ cartItems, subtotal, deliveryFee, freeFrom, minOrder, discount, total, isOpen, promo, setPromo, tid, ac, setQty, onBack, onCheckout }) {
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const applyPromo = async () => {
    if (!code.trim()) return
    setChecking(true)
    const res = await validatePromoCode(tid, code, subtotal)
    setChecking(false)
    if (res.valid) { setPromo(res); toast.success(`-${fmt(res.discount)} Rabatt!`) }
    else toast.error(res.message)
  }
  return (
    <>
      <div style={{ background: '#fff', borderBottom: '1px solid #eee', padding: '13px 16px', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 50 }}>
        <button onClick={onBack} style={{ width: 36, height: 36, borderRadius: '50%', background: '#f0ece6', border: 'none', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Warenkorb</div>
      </div>
      <div style={{ padding: '16px 16px 140px' }}>
        {cartItems.map(i => (
          <div key={i.id} style={{ background: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
            <div style={{ width: 50, height: 50, borderRadius: 10, background: '#f0ece6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, overflow: 'hidden' }}>
              {i.image_url ? <img src={i.image_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🍽️'}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{i.name}</div>
              <div style={{ fontSize: 13, color: '#6b6560' }}>{fmt(i.price * i.qty)}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={() => setQty(i.id, -1)} style={{ width: 30, height: 30, borderRadius: '50%', border: `1.5px solid ${ac}`, background: 'transparent', color: ac, fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>−</button>
              <span style={{ fontWeight: 700, minWidth: 16, textAlign: 'center' }}>{i.qty}</span>
              <button onClick={() => setQty(i.id, 1)} style={{ width: 30, height: 30, borderRadius: '50%', border: 'none', background: ac, color: '#fff', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>+</button>
            </div>
          </div>
        ))}
        {promo ? (
          <div style={{ background: 'rgba(26,158,92,0.08)', border: '1.5px solid rgba(26,158,92,0.2)', borderRadius: 12, padding: '11px 14px', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#1a9e5c', fontWeight: 500 }}>🎁 {promo.promo?.code} — -{fmt(promo.discount)}</span>
            <button onClick={() => setPromo(null)} style={{ background: 'none', border: 'none', color: '#1a9e5c', cursor: 'pointer', fontSize: 20 }}>×</button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Rabattcode" onKeyDown={e => e.key === 'Enter' && applyPromo()}
              style={{ flex: 1, background: '#fff', border: '1.5px solid rgba(0,0,0,0.1)', borderRadius: 11, padding: '10px 14px', fontSize: 13, outline: 'none' }} />
            <button onClick={applyPromo} disabled={checking} style={{ background: '#1c1b18', color: '#fff', border: 'none', borderRadius: 11, padding: '10px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{checking ? '…' : 'Einlösen'}</button>
          </div>
        )}
        <div style={{ background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
          {[['Zwischensumme', fmt(subtotal), false], [`Lieferung${deliveryFee === 0 && subtotal > 0 ? ' (kostenlos!)' : ''}`, fmt(deliveryFee), deliveryFee === 0 && subtotal > 0], discount > 0 ? ['Rabatt', `-${fmt(discount)}`, true] : null, ['Gesamt', fmt(total), false, true]].filter(Boolean).map(([l, v, g, bold]) => (
            <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(0,0,0,0.05)', fontSize: 13 }}>
              <span style={{ color: '#6b6560' }}>{l}</span>
              <span style={{ fontWeight: bold ? 700 : 400, color: g ? '#1a9e5c' : '#18160f' }}>{v}</span>
            </div>
          ))}
          {subtotal < freeFrom && subtotal > 0 && <div style={{ fontSize: 11, color: '#b0aaa3', marginTop: 4 }}>Noch {fmt(freeFrom - subtotal)} bis zur kostenlosen Lieferung</div>}
        </div>
      </div>
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, padding: '12px 16px 28px', background: '#fff', borderTop: '1px solid #eee' }}>
        {subtotal < minOrder && <div style={{ fontSize: 12, color: '#f04040', textAlign: 'center', marginBottom: 6 }}>Mindestbestellwert {fmt(minOrder)} — noch {fmt(minOrder - subtotal)}</div>}
        <button onClick={onCheckout} disabled={cartItems.length === 0 || subtotal < minOrder || !isOpen}
          style={{ width: '100%', background: subtotal >= minOrder && isOpen ? ac : '#d0ccc8', color: '#fff', border: 'none', borderRadius: 13, padding: '14px', fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{!isOpen ? 'Geschlossen' : 'Zur Bestellung →'}</span><span>{fmt(total)}</span>
        </button>
      </div>
    </>
  )
}

function CheckoutScreen({ form, setForm, errors, setErrors, cartItems, subtotal, deliveryFee, discount, total, placing, ac, onBack, onPlace }) {
  const F = (k, v) => { setForm(p => ({ ...p, [k]: v })); setErrors(p => ({ ...p, [k]: '' })) }
  const Inp = ({ k, placeholder, type = 'text', style = {} }) => (
    <input type={type} value={form[k]} onChange={e => F(k, e.target.value)} placeholder={placeholder}
      style={{ width: '100%', background: '#fff', border: `1.5px solid ${errors[k] ? '#f04040' : 'rgba(0,0,0,0.1)'}`, borderRadius: 12, padding: '11px 14px', fontSize: 13, outline: 'none', ...style }} />
  )
  return (
    <>
      <div style={{ background: '#fff', borderBottom: '1px solid #eee', padding: '13px 16px', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 50 }}>
        <button onClick={onBack} style={{ width: 36, height: 36, borderRadius: '50%', background: '#f0ece6', border: 'none', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Deine Angaben</div>
      </div>
      <div style={{ padding: '16px 16px 140px' }}>
        {[['👤 Kontakt', [['name','Vor- und Nachname'],['email','E-Mail','email'],['phone','Telefon','tel']]], ['📍 Lieferadresse', [['street','Straße und Hausnummer'],['zip','PLZ'],['city','Stadt']]]].map(([title, fields]) => (
          <div key={title} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>{title}</div>
            {fields.map(([k, p, t = 'text']) => (
              <div key={k} style={{ marginBottom: 10 }}>
                <Inp k={k} placeholder={p} type={t} />
                {errors[k] && <div style={{ fontSize: 11, color: '#f04040', marginTop: 3 }}>{errors[k]}</div>}
              </div>
            ))}
          </div>
        ))}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📝 Anmerkung</div>
          <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="z.B. kein Koriander, 2. Stock" style={{ width: '100%', background: '#fff', border: '1.5px solid rgba(0,0,0,0.1)', borderRadius: 12, padding: '11px 14px', fontSize: 13, resize: 'none', outline: 'none', minHeight: 60 }} />
        </div>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>💳 Zahlung</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[['cash', '💵 Bar bei Lieferung'], ['card', '💳 Karte']].map(([k, l]) => (
              <button key={k} onClick={() => setForm(p => ({ ...p, payment: k }))} style={{ padding: '11px', borderRadius: 10, border: `1.5px solid ${form.payment === k ? ac : 'rgba(0,0,0,0.1)'}`, background: form.payment === k ? `${ac}15` : '#fff', color: form.payment === k ? ac : '#6b6560', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>{l}</button>
            ))}
          </div>
        </div>
        <div style={{ background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
          {cartItems.map(i => <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #f0ece6', fontSize: 13 }}><span style={{ color: '#6b6560' }}>{i.name} ×{i.qty}</span><span>{fmt(i.price * i.qty)}</span></div>)}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 14 }}><span style={{ fontWeight: 700 }}>Gesamt</span><span style={{ fontWeight: 700, color: ac }}>{fmt(total)}</span></div>
        </div>
      </div>
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, padding: '12px 16px 28px', background: '#fff', borderTop: '1px solid #eee' }}>
        <button onClick={onPlace} disabled={placing} style={{ width: '100%', background: placing ? '#d0ccc8' : ac, color: '#fff', border: 'none', borderRadius: 13, padding: '14px', fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{placing ? 'Wird aufgegeben…' : '✓ Jetzt bestellen'}</span><span>{fmt(total)}</span>
        </button>
      </div>
    </>
  )
}

function TrackingScreen({ order, ac, driverPos, s, onBack }) {
  const STEPS = [
    { key: 'pending',    icon: '✅', label: 'Bestätigt',      desc: 'Restaurant hat deine Bestellung' },
    { key: 'confirmed',  icon: '📋', label: 'Angenommen',     desc: 'Wird vorbereitet' },
    { key: 'preparing',  icon: '🍳', label: 'In Zubereitung', desc: 'Die Küche ist dran' },
    { key: 'ready',      icon: '📦', label: 'Bereit',         desc: 'Warte auf Fahrer' },
    { key: 'picked_up',  icon: '🛵', label: 'Abgeholt',       desc: 'Fahrer ist unterwegs' },
    { key: 'delivering', icon: '🏎️', label: 'Unterwegs',     desc: 'Gleich bei dir!' },
    { key: 'delivered',  icon: '🏠', label: 'Geliefert!',     desc: 'Guten Appetit!' },
  ]
  const idx = Math.max(0, STEPS.findIndex(s => s.key === order?.status))
  const cur = STEPS[idx]
  return (
    <div>
      <div style={{ background: '#1c1b18', color: '#fff', padding: '28px 20px 36px', textAlign: 'center' }}>
        <div style={{ fontSize: 56, marginBottom: 10 }}>{cur.icon}</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{cur.label}</div>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)' }}>{cur.desc}</div>
        {order?.status !== 'delivered' && (
          <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 12, padding: '10px 20px', marginTop: 14, display: 'inline-block' }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: ac }}>{Math.max(0, (Number(s.avg_delivery_minutes) || 30) - idx * 5)}</span>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', marginLeft: 6 }}>Min geschätzt</span>
          </div>
        )}
      </div>
      <div style={{ padding: 20 }}>
        {STEPS.map((step, i) => (
          <div key={step.key} style={{ display: 'flex', gap: 14, marginBottom: 14, opacity: i > idx + 1 ? 0.3 : 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, background: i < idx ? '#1a9e5c' : i === idx ? ac : '#edeae5', color: i <= idx ? '#fff' : '#b0aaa3', animation: i === idx ? 'pulse 2s infinite' : 'none', flexShrink: 0 }}>{i < idx ? '✓' : i + 1}</div>
              {i < STEPS.length - 1 && <div style={{ width: 2, height: 22, background: i < idx ? '#1a9e5c' : '#edeae5', margin: '4px 0' }} />}
            </div>
            <div style={{ paddingTop: 7 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: i === idx ? ac : '#18160f' }}>{step.label}</div>
              <div style={{ fontSize: 11, color: '#6b6560', marginTop: 1 }}>{step.desc}</div>
            </div>
          </div>
        ))}
        {driverPos && <a href={`https://maps.google.com/?q=${driverPos.lat},${driverPos.lng}`} target="_blank" rel="noopener" style={{ display: 'block', background: '#fff', borderRadius: 12, padding: 14, textAlign: 'center', fontSize: 14, color: '#18160f', textDecoration: 'none', marginBottom: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>🗺️ Fahrer auf Karte verfolgen</a>}
        {order && (
          <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: 12, color: '#b0aaa3', marginBottom: 8 }}>Bestellung #{order.order_number}</div>
            {(order.items || []).map((i, n) => <div key={n} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #f0ece6', fontSize: 13 }}><span style={{ color: '#6b6560' }}>{i.name} ×{i.qty}</span><span>{fmt(i.price * i.qty)}</span></div>)}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 14 }}><span style={{ fontWeight: 700 }}>Gesamt</span><span style={{ fontWeight: 700, color: ac }}>{fmt(order.total)}</span></div>
          </div>
        )}
        <button onClick={onBack} style={{ width: '100%', background: '#1c1b18', color: '#fff', border: 'none', borderRadius: 13, padding: '13px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>← Zurück zum Menü</button>
      </div>
    </div>
  )
}


// Stripe Payment Intent für Online-Zahlung
async function initiateStripePayment(tenantId, orderId, total, customerEmail) {
  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
    // Nutze stripe-checkout (Hosted Checkout) statt Payment Intent
    // → gibt echte URL zurück → echter Stripe Checkout
    const res = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
      body: JSON.stringify({
        amount_cents: Math.round(total * 100),
        email: customerEmail,
        description: `Bestellung #${orderId}`,
        slug: tenantId,
        // Erfolg/Abbruch zurück zur App
        success_url: `${window.location.origin}?payment=success&order=${orderId}`,
        cancel_url: `${window.location.origin}?payment=cancelled`,
      })
    })
    const data = await res.json()
    if (data.error) throw new Error(data.error)
    if (data.url) {
      // Echter Redirect zu Stripe Hosted Checkout
      window.location.href = data.url
    }
    return data
  } catch (e) {
    console.error('Stripe Checkout Fehler:', e.message)
    toast.error('Online-Zahlung nicht verfügbar. Bitte Bar wählen.')
    return null
  }
}

function ReviewScreen({ order, tid, tenantName, ac, onDone }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const submit = async () => {
    if (!rating) { toast.error('Bitte Sterne vergeben'); return }
    setSaving(true)
    try { await createReview({ tenant_id: tid, order_id: order?.id, customer_name: order?.customer_name, customer_email: order?.customer_email, rating, comment: comment.trim() || null }); setDone(true) }
    catch { toast.error('Fehler beim Speichern') }
    setSaving(false)
  }
  if (done) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}><div><div style={{ fontSize: 64, marginBottom: 16 }}>🙏</div><div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Danke!</div><button onClick={onDone} style={{ background: ac, color: '#fff', border: 'none', borderRadius: 13, padding: '13px 32px', fontSize: 15, fontWeight: 700, cursor: 'pointer', marginTop: 16 }}>Weiter bestellen</button></div></div>


  return (
    <div style={{ padding: 24 }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Wie war {tenantName}?</div>
        <div style={{ fontSize: 14, color: '#6b6560' }}>Dein Feedback hilft uns besser zu werden</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 20 }}>
        {[1,2,3,4,5].map(s => <button key={s} onClick={() => setRating(s)} style={{ fontSize: 44, background: 'none', border: 'none', cursor: 'pointer', filter: s <= rating ? 'none' : 'grayscale(1)', transform: s <= rating ? 'scale(1.1)' : 'scale(1)', transition: 'all 0.15s' }}>⭐</button>)}
      </div>
      {rating > 0 && <div style={{ textAlign: 'center', marginBottom: 16, fontSize: 14, color: ac, fontWeight: 500 }}>{['','😞','😕','😐','😊','🤩'][rating]}</div>}
      <textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Was hat dir gefallen?" style={{ width: '100%', background: '#fff', border: '1.5px solid rgba(0,0,0,0.1)', borderRadius: 12, padding: '12px 14px', fontSize: 13, resize: 'none', outline: 'none', minHeight: 80, marginBottom: 16 }} />
      <button onClick={submit} disabled={saving || !rating} style={{ width: '100%', background: rating ? ac : '#d0ccc8', color: '#fff', border: 'none', borderRadius: 13, padding: '14px', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Wird gespeichert…' : 'Bewertung abschicken'}</button>
      <button onClick={onDone} style={{ width: '100%', background: 'none', border: 'none', padding: '12px 0', fontSize: 13, color: '#b0aaa3', cursor: 'pointer', marginTop: 4 }}>Überspringen</button>
    </div>
  )
}
