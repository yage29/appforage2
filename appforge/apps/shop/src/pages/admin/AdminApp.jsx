import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getShopCategories, getShopProducts, getShopOrders, uploadAsset } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
const AC = '#db2777'
const fmt = n => `€ ${Number(n||0).toFixed(2)}`
export default function ShopAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('orders')
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [cats, setCats] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [img, setImg] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { if(tenant?.id) load() }, [tenant?.id])
  const load = async () => {
    const [o,p,c] = await Promise.all([getShopOrders(tenant.id),getShopProducts(tenant.id),getShopCategories(tenant.id)])
    setOrders(o); setProducts(p); setCats(c)
  }
  const updateOrderStatus = async (id, status) => {
    await supabase.from('shop_orders').update({ status }).eq('id', id)
    setOrders(p=>p.map(o=>o.id===id?{...o,status}:o))
    toast.success('Status aktualisiert')

    // E-Mail an Kunden wenn Status sich ändert
    const order = orders.find(o => o.id === id)
    if (order?.customer_email && ['processing','shipped','delivered'].includes(status)) {
      const statusMsg = { processing:'Deine Bestellung wird bearbeitet', shipped:'Deine Bestellung ist unterwegs', delivered:'Deine Bestellung wurde geliefert' }
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
      fetch(`${supabaseUrl}/functions/v1/send-notification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': supabaseKey, 'Authorization': `Bearer ${supabaseKey}` },
        body: JSON.stringify({
          template_name: 'shop_status_update',
          recipient_email: order.customer_email,
          tenant_id: tenant.id,
          variables: {
            name: order.customer_name || 'Kunde',
            order_number: String(order.order_number),
            status_message: statusMsg[status] || status,
            business_name: tenant.name || '',
            tracking_number: order.tracking_number || '',
          }
        })
      }).catch(() => {})
    }
  }
  const saveProduct = async () => {
    if (!form.name||!form.price) { toast.error('Name und Preis erforderlich'); return }
    setSaving(true)
    try {
      let image_url = form.image_url||null
      if (img) image_url = await uploadAsset(tenant.id, img)
      const data = { tenant_id:tenant.id, name:form.name.trim(), description:form.description||'', price:parseFloat(form.price), compare_price:form.compare_price?parseFloat(form.compare_price):null, category_id:form.category_id||null, stock:form.stock?parseInt(form.stock):null, is_available:form.is_available!==false, image_url }
      if (modal.product) await supabase.from('shop_products').update(data).eq('id', modal.product.id)
      else await supabase.from('shop_products').insert(data)
      await load(); setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }
  const addCat = async () => { const n=prompt('Kategorie-Name:'); if(!n) return; await supabase.from('shop_categories').insert({ tenant_id:tenant.id, name:n.trim() }); await load() }
  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a0f',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontFamily:'DM Sans,sans-serif' }}>Laden…</div>
  const inp = { width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }
  const STATUS_COLOR = { pending:'#f0a500',paid:'#3ecf8e',processing:'#4da6ff',shipped:'#7c3aed',delivered:'#3ecf8e',cancelled:'#f04040' }
  return (
    <div style={{ display:'flex',minHeight:'100vh',background:'#0a0a0f',fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200,background:'#111118',borderRight:'1px solid rgba(255,255,255,0.07)',display:'flex',flexDirection:'column',position:'fixed',top:0,bottom:0 }}>
        <div style={{ padding:'18px 14px',borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url&&<img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Shop Admin</div>
        </div>
        <nav style={{ flex:1,padding:'10px 8px' }}>
          {[['orders','📦','Bestellungen'],['products','🛍️','Produkte'],['categories','🏷️','Kategorien']].map(([k,i,l])=>(
            <div key={k} onClick={()=>setTab(k)} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,marginBottom:2,cursor:'pointer',background:tab===k?`${AC}15`:'transparent',border:`1px solid ${tab===k?`${AC}33`:'transparent'}` }}>
              <span>{i}</span><span style={{ fontSize:13,fontWeight:tab===k?600:400,color:tab===k?AC:'#9b9690' }}>{l}</span>
            </div>
          ))}
        </nav>
        <div style={{ padding:'10px 8px',borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>
      <div style={{ flex:1,marginLeft:200,padding:'24px 28px' }}>
        {tab==='orders'&&(
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>Bestellungen ({orders.length})</h1>

          <QRCodeSection tenant={tenant} />
                      {orders.map(o=>(
              <div key={o.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:18,marginBottom:12 }}>
                <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12 }}>
                  <div><span style={{ fontSize:14,fontWeight:600,color:'#f0ede8' }}>#{o.order_number} — {o.customer_name}</span><div style={{ fontSize:12,color:'#5c5955',marginTop:2 }}>{o.customer_email} · {new Date(o.created_at).toLocaleDateString('de')}</div></div>
                  <div style={{ display:'flex',gap:8,alignItems:'center' }}>
                    <span style={{ background:`${STATUS_COLOR[o.status]||'#9b9690'}18`,color:STATUS_COLOR[o.status]||'#9b9690',fontSize:11,fontWeight:600,padding:'4px 10px',borderRadius:6 }}>{o.status}</span>
                    <span style={{ fontSize:14,fontWeight:700,color:AC }}>{fmt(o.total)}</span>
                  </div>
                </div>
                <div style={{ fontSize:12,color:'#5c5955',marginBottom:10 }}>{(o.items||[]).map(i=>`${i.name} ×${i.qty}`).join(' · ')}</div>
                {o.shipping_address&&<div style={{ fontSize:12,color:'#5c5955',marginBottom:10 }}>📦 {o.shipping_address.street}, {o.shipping_address.zip} {o.shipping_address.city}</div>}
                <div style={{ display:'flex',gap:6,flexWrap:'wrap' }}>
                  {['paid','processing','shipped','delivered','cancelled'].filter(s=>s!==o.status).map(s=>(
                    <button key={s} onClick={()=>updateOrderStatus(o.id,s)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:7,padding:'5px 10px',fontSize:11,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>→ {s}</button>
                  ))}
                </div>
              </div>
            ))}
            {orders.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Bestellungen</div>}
          </div>
        )}
        {tab==='products'&&(
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Produkte ({products.length})</h1>
              <button onClick={()=>{setForm({is_available:true});setImg(null);setModal({product:null})}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Produkt</button>
            </div>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))',gap:14 }}>
              {products.map(p=>(
                <div key={p.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,overflow:'hidden' }}>
                  <div style={{ height:120,background:'rgba(255,255,255,0.03)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:36,overflow:'hidden' }}>{p.image_url?<img src={p.image_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} />:'📦'}</div>
                  <div style={{ padding:'12px 14px' }}>
                    <div style={{ fontSize:14,fontWeight:600,color:'#f0ede8',marginBottom:4 }}>{p.name}</div>
                    <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                      <div><div style={{ fontSize:15,fontWeight:700,color:AC }}>{fmt(p.price)}</div>{p.compare_price&&<div style={{ fontSize:11,color:'#5c5955',textDecorationLine:'line-through' }}>{fmt(p.compare_price)}</div>}</div>
                      {p.stock!==null&&<div style={{ fontSize:11,color:'#5c5955' }}>Lager: {p.stock}</div>}
                    </div>
                    <div style={{ display:'flex',gap:6,marginTop:8 }}>
                      <button onClick={()=>{setForm({...p});setImg(null);setModal({product:p})}} style={{ flex:1,background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:7,padding:'6px',fontSize:11,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>✏️ Bearbeiten</button>
                      <button onClick={async()=>{if(confirm('Löschen?')){await supabase.from('shop_products').delete().eq('id',p.id);setProducts(prev=>prev.filter(x=>x.id!==p.id));toast.success('Gelöscht')}}} style={{ background:'rgba(240,64,64,0.1)',border:'1px solid rgba(240,64,64,0.2)',borderRadius:7,padding:'6px 8px',fontSize:11,color:'#f04040',cursor:'pointer' }}>🗑️</button>
                    </div>
                  </div>
                </div>
              ))}
              {products.length===0&&<div style={{ gridColumn:'1/-1',textAlign:'center',padding:48,color:'#5c5955' }}>Noch keine Produkte</div>}
            </div>
          </div>
        )}
        {tab==='categories'&&(
          <div>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
              <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Kategorien</h1>
              <button onClick={addCat} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Kategorie</button>
            </div>
            {cats.map(c=>(
              <div key={c.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:16,marginBottom:10,display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                <div style={{ fontSize:14,fontWeight:500,color:'#f0ede8' }}>{c.name}</div>
                <div style={{ fontSize:12,color:'#5c5955' }}>{products.filter(p=>p.category_id===c.id).length} Produkte</div>
              </div>
            ))}
            {cats.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Kategorien</div>}
          </div>
        )}
      </div>
      {modal&&(
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:460,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:18 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>{modal.product?'Produkt bearbeiten':'Produkt hinzufügen'}</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Produkt-Name'],['description','Beschreibung','Kurze Beschreibung'],['price','Preis € *','29.90'],['compare_price','Streichpreis €','49.90'],['stock','Lagerbestand','100']].map(([k,l,p])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><input value={form[k]||''} onChange={e=>setForm(prev=>({...prev,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Kategorie</div>
              <select value={form.category_id||''} onChange={e=>setForm(p=>({...p,category_id:e.target.value}))} style={inp}>
                <option value="">Keine</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Bild</div><input type="file" accept="image/*" onChange={e=>setImg(e.target.files[0])} style={{ fontSize:12,color:'#9b9690' }} /></div>
            <label style={{ display:'flex',alignItems:'center',gap:8,cursor:'pointer',marginBottom:16 }}><input type="checkbox" checked={form.is_available!==false} onChange={e=>setForm(p=>({...p,is_available:e.target.checked}))} /><span style={{ fontSize:13,color:'#9b9690' }}>Verfügbar</span></label>
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end' }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveProduct} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


function QRCodeSection({ tenant }) {
  const ac = tenant?.primary_color || '#7c3aed'
  const url = typeof window !== 'undefined'
    ? window.location.origin + (new URLSearchParams(window.location.search).get('slug') ? '?slug=' + new URLSearchParams(window.location.search).get('slug') : '')
    : ''
  const qrColor = ac.replace('#', '')
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}&color=${qrColor}&bgcolor=ffffff&margin=10`

  const downloadQR = async () => {
    try {
      const res = await fetch(qrSrc)
      const blob = await res.blob()
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
      a.download = (tenant?.slug || 'app') + '-qr-code.png'; a.click()
    } catch { alert('Screenshot verwenden') }
  }

  return (
    <div style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:20, marginTop:20 }}>
      <div style={{ fontSize:14, fontWeight:700, color:'#f0ede8', marginBottom:4 }}>📱 App-QR-Code</div>
      <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:16, lineHeight:1.6 }}>
        Kunden scannen → App ist sofort auf dem Handy.<br/>Für Instagram, Flyer, Aufsteller.
      </div>
      <div style={{ display:'flex', gap:14, alignItems:'flex-start', flexWrap:'wrap' }}>
        <div style={{ background:'#fff', borderRadius:12, padding:10, flexShrink:0 }}>
          <img src={qrSrc} alt="QR Code" style={{ width:130, height:130, display:'block' }} />
        </div>
        <div style={{ flex:1, minWidth:160 }}>
          <div style={{ background:'rgba(255,255,255,0.06)', borderRadius:8, padding:'8px 12px', fontSize:11, color:ac, wordBreak:'break-all', marginBottom:10 }}>{url}</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button onClick={downloadQR} style={{ background:ac, color:'#fff', border:'none', borderRadius:8, padding:'8px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>⬇ QR laden</button>
            <button onClick={() => navigator.clipboard?.writeText(url).then(() => alert('Kopiert!'))} style={{ background:'rgba(255,255,255,0.08)', color:'#f0ede8', border:'1px solid rgba(255,255,255,0.12)', borderRadius:8, padding:'8px 14px', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>🔗 Link</button>
          </div>
          <div style={{ marginTop:8, fontSize:11, color:'rgba(255,255,255,0.3)', lineHeight:1.6 }}>iPhone: Teilen ↑ → Home-Bildschirm<br/>Android: ⋮ → App installieren</div>
        </div>
      </div>
    </div>
  )
}
