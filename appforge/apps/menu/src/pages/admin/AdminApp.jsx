import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, getCategories, getMenu, createCategory, createMenuItem, updateMenuItem, deleteMenuItem, uploadAsset } from '../../lib/supabase'
import toast from 'react-hot-toast'
const AC = '#d97706'
const fmt = n => `€ ${Number(n).toFixed(2)}`
export default function MenuAdminApp() {
  const { tenant } = useTenant()
  const [cats, setCats] = useState([])
  const [menu, setMenu] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [img, setImg] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { if(tenant?.id) load() }, [tenant?.id])
  const load = async () => { const [c,m] = await Promise.all([getCategories(tenant.id),getMenu(tenant.id)]); setCats(c); setMenu(m) }
  const inp = { width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }
  const saveItem = async () => {
    if (!form.name||!form.price) { toast.error('Name und Preis erforderlich'); return }
    setSaving(true)
    try {
      let image_url = form.image_url||null
      if (img) image_url = await uploadAsset(tenant.id, img)
      const data = { tenant_id:tenant.id, name:form.name.trim(), description:form.description||'', price:parseFloat(form.price), category_id:form.category_id||null, allergens:form.allergens?form.allergens.split(',').map(s=>s.trim()).filter(Boolean):[], is_available:form.is_available!==false, image_url }
      if (modal.item) await updateMenuItem(modal.item.id, data)
      else await createMenuItem(data)
      await load(); setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }
  const addCat = async () => { const n=prompt('Kategorie-Name:'); if(!n) return; try { await createCategory(tenant.id, n.trim()); await load(); toast.success('Kategorie erstellt') } catch(e) { toast.error(e.message) } }
  const del = async (id) => { if(!confirm('Löschen?')) return; try { await deleteMenuItem(id); setMenu(p=>p.filter(i=>i.id!==id)); toast.success('Gelöscht') } catch(e) { toast.error(e.message) } }
  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a0f',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontFamily:'DM Sans,sans-serif' }}>Laden…</div>
  return (
    <div style={{ display:'flex',minHeight:'100vh',background:'#0a0a0f',fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200,background:'#111118',borderRight:'1px solid rgba(255,255,255,0.07)',display:'flex',flexDirection:'column',position:'fixed',top:0,bottom:0 }}>
        <div style={{ padding:'18px 14px',borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url&&<img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Speisekarte Admin</div>
        </div>
        <div style={{ flex:1,padding:'16px 14px' }}>
          <button onClick={addCat} style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'8px',fontSize:12,color:'#9b9690',cursor:'pointer',marginBottom:8,fontFamily:'DM Sans,sans-serif' }}>+ Kategorie</button>
          {cats.map(c=><div key={c.id} style={{ fontSize:12,color:'#9b9690',padding:'6px 8px' }}>{c.name} ({menu.filter(i=>i.category_id===c.id).length})</div>)}
        </div>
        <div style={{ padding:'10px 8px',borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          <div onClick={()=>signOut().then(()=>window.location.href='/admin/login')} style={{ display:'flex',alignItems:'center',gap:9,padding:'8px 10px',borderRadius:8,cursor:'pointer',color:'#9b9690',fontSize:13 }}>🚪 Abmelden</div>
        </div>
      </div>
      <div style={{ flex:1,marginLeft:200,padding:'24px 28px' }}>
        <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20 }}>
          <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8' }}>Speisekarte ({menu.length})</h1>

          <QRCodeSection tenant={tenant} />
                    <button onClick={()=>{setForm({is_available:true});setImg(null);setModal({item:null})}} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>+ Gericht</button>
        </div>
        <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:14 }}>
          {menu.map(item=>(
            <div key={item.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,overflow:'hidden' }}>
              <div style={{ height:110,background:'rgba(255,255,255,0.03)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:36,overflow:'hidden' }}>{item.image_url?<img src={item.image_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} />:'🍽️'}</div>
              <div style={{ padding:'12px 14px' }}>
                <div style={{ display:'flex',justifyContent:'space-between',marginBottom:4 }}><div style={{ fontSize:14,fontWeight:600,color:'#f0ede8' }}>{item.name}</div><div style={{ fontSize:14,fontWeight:700,color:AC }}>{fmt(item.price)}</div></div>
                {item.description&&<div style={{ fontSize:12,color:'#5c5955',marginBottom:6,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical' }}>{item.description}</div>}
                <div style={{ display:'flex',gap:6,marginTop:8 }}>
                  <button onClick={()=>{setForm({...item,allergens:(item.allergens||[]).join(', ')});setImg(null);setModal({item})}} style={{ flex:1,background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:7,padding:'6px',fontSize:11,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>✏️ Bearbeiten</button>
                  <button onClick={()=>del(item.id)} style={{ background:'rgba(240,64,64,0.1)',border:'1px solid rgba(240,64,64,0.2)',borderRadius:7,padding:'6px 8px',fontSize:11,color:'#f04040',cursor:'pointer' }}>🗑️</button>
                </div>
              </div>
            </div>
          ))}
          {menu.length===0&&<div style={{ gridColumn:'1/-1',textAlign:'center',padding:48,color:'#5c5955' }}>Noch keine Gerichte. Klicke auf "+ Gericht".</div>}
        </div>
      </div>
      {modal&&(
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:460,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:18 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>{modal.item?'Gericht bearbeiten':'Gericht hinzufügen'}</div><button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name *','Spaghetti Carbonara'],['description','Beschreibung','Kurze Beschreibung'],['price','Preis € *','12.90'],['allergens','Allergene (komma-getrennt)','Gluten, Milch']].map(([k,l,p])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><input value={form[k]||''} onChange={e=>setForm(prev=>({...prev,[k]:e.target.value}))} placeholder={p} style={inp} /></div>
            ))}
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Kategorie</div>
              <select value={form.category_id||''} onChange={e=>setForm(p=>({...p,category_id:e.target.value}))} style={{ ...inp }}>
                <option value="">Keine Kategorie</option>
                {cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Bild (optional)</div><input type="file" accept="image/*" onChange={e=>setImg(e.target.files[0])} style={{ fontSize:12,color:'#9b9690' }} /></div>
            <label style={{ display:'flex',alignItems:'center',gap:8,cursor:'pointer',marginBottom:16 }}><input type="checkbox" checked={form.is_available!==false} onChange={e=>setForm(p=>({...p,is_available:e.target.checked}))} /><span style={{ fontSize:13,color:'#9b9690' }}>Verfügbar</span></label>
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end' }}>
              <button onClick={()=>setModal(null)} style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:10,padding:'9px 18px',fontSize:13,color:'#9b9690',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>
              <button onClick={saveItem} disabled={saving} style={{ background:AC,color:'#fff',border:'none',borderRadius:10,padding:'9px 18px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'…':'Speichern'}</button>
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
