import { useState, useEffect } from 'react'
import { getCategories, getMenu, createCategory, updateCategory, deleteCategory, createMenuItem, updateMenuItem, deleteMenuItem, uploadAsset } from '../../lib/supabase'
import { Card, Btn, Inp, AC } from './_ui'
import toast from 'react-hot-toast'
const fmt = n => `€ ${Number(n).toFixed(2)}`

export default function Menu({ tenantId }) {
  const [cats, setCats] = useState([])
  const [menu, setMenu] = useState([])
  const [activeCat, setActiveCat] = useState(null)
  const [modal, setModal] = useState(null) // {type:'category'|'item', data?}
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [imageFile, setImageFile] = useState(null)

  useEffect(() => { if(tenantId) load() }, [tenantId])
  const load = () => Promise.all([getCategories(tenantId), getMenu(tenantId)]).then(([c,m]) => { setCats(c); setMenu(m) })

  const openCat = (cat=null) => { setForm(cat?{name:cat.name}:{name:''}); setModal({type:'category',data:cat}) }
  const openItem = (item=null) => {
    setForm(item ? { name:item.name, description:item.description||'', price:String(item.price), category_id:item.category_id||'', allergens:(item.allergens||[]).join(', '), is_available:item.is_available } : { name:'', description:'', price:'', category_id:activeCat||'', allergens:'', is_available:true })
    setImageFile(null)
    setModal({type:'item',data:item})
  }

  const saveCat = async () => {
    if (!form.name?.trim()) { toast.error('Name erforderlich'); return }
    setSaving(true)
    try {
      if (modal.data) { await updateCategory(modal.data.id, form.name.trim()) }
      else { await createCategory(tenantId, form.name.trim()) }
      await load(); setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const deleteCat = async (id) => {
    if (!confirm('Kategorie löschen? Alle Gerichte werden auch gelöscht.')) return
    try { await deleteCategory(id); await load(); toast.success('Gelöscht') } catch(e) { toast.error(e.message) }
  }

  const saveItem = async () => {
    if (!form.name?.trim() || !form.price) { toast.error('Name und Preis erforderlich'); return }
    setSaving(true)
    try {
      let image_url = modal.data?.image_url || null
      if (imageFile) image_url = await uploadAsset(tenantId, imageFile)
      const data = {
        tenant_id: tenantId,
        name: form.name.trim(),
        description: form.description?.trim() || '',
        price: parseFloat(form.price),
        category_id: form.category_id || null,
        allergens: form.allergens ? form.allergens.split(',').map(s=>s.trim()).filter(Boolean) : [],
        is_available: form.is_available !== false,
        image_url,
      }
      if (modal.data) { await updateMenuItem(modal.data.id, data) }
      else { await createMenuItem(data) }
      await load(); setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const deleteItem = async (id) => {
    if (!confirm('Gericht löschen?')) return
    try { await deleteMenuItem(id); setMenu(p=>p.filter(i=>i.id!==id)); toast.success('Gelöscht') } catch(e) { toast.error(e.message) }
  }

  const filteredMenu = activeCat ? menu.filter(i=>i.category_id===activeCat) : menu

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <h1 style={{ fontSize:22, fontWeight:800, color:'#f0ede8', letterSpacing:'-0.02em' }}>Speisekarte</h1>
        <div style={{ display:'flex', gap:8 }}>
          <Btn onClick={() => openCat()} ghost small>+ Kategorie</Btn>
          <Btn onClick={() => openItem()}>+ Gericht</Btn>
        </div>
      </div>
      {/* Kategorien */}
      <div style={{ display:'flex', gap:6, marginBottom:16, overflowX:'auto', scrollbarWidth:'none' }}>
        <button onClick={()=>setActiveCat(null)} style={{ flexShrink:0,padding:'7px 14px',borderRadius:20,border:`1px solid ${!activeCat?AC:'rgba(255,255,255,0.1)'}`,background:!activeCat?`${AC}15`:'transparent',color:!activeCat?AC:'#9b9690',fontSize:12,fontWeight:500,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Alle ({menu.length})</button>
        {cats.map(c => (
          <div key={c.id} style={{ flexShrink:0, display:'flex', alignItems:'center', gap:4 }}>
            <button onClick={()=>setActiveCat(c.id===activeCat?null:c.id)} style={{ padding:'7px 12px',borderRadius:20,border:`1px solid ${c.id===activeCat?AC:'rgba(255,255,255,0.1)'}`,background:c.id===activeCat?`${AC}15`:'transparent',color:c.id===activeCat?AC:'#9b9690',fontSize:12,fontWeight:500,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>
              {c.name} ({menu.filter(i=>i.category_id===c.id).length})
            </button>
            <button onClick={()=>openCat(c)} style={{ background:'none',border:'none',color:'#5c5955',cursor:'pointer',fontSize:13 }}>✏️</button>
            <button onClick={()=>deleteCat(c.id)} style={{ background:'none',border:'none',color:'rgba(240,64,64,0.6)',cursor:'pointer',fontSize:13 }}>🗑️</button>
          </div>
        ))}
      </div>
      {/* Menu Items */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:14 }}>
        {filteredMenu.map(item => (
          <div key={item.id} style={{ background:'#111110', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, overflow:'hidden' }}>
            <div style={{ height:120, background:'rgba(255,255,255,0.03)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:40, position:'relative', overflow:'hidden' }}>
              {item.image_url ? <img src={item.image_url} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : '🍽️'}
              {!item.is_available && <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, color:'#f04040', fontWeight:600 }}>Nicht verfügbar</div>}
            </div>
            <div style={{ padding:'12px 14px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:4 }}>
                <div style={{ fontSize:14, fontWeight:600, color:'#f0ede8' }}>{item.name}</div>
                <div style={{ fontSize:14, fontWeight:700, color:AC }}>{fmt(item.price)}</div>
              </div>
              {item.description && <div style={{ fontSize:12, color:'#5c5955', lineHeight:1.4, marginBottom:6, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical' }}>{item.description}</div>}
              <div style={{ fontSize:11, color:'#5c5955', marginBottom:8 }}>{item.menu_categories?.name || 'Keine Kategorie'}</div>
              <div style={{ display:'flex', gap:6 }}>
                <Btn onClick={()=>openItem(item)} ghost small>✏️ Bearbeiten</Btn>
                <Btn onClick={()=>deleteItem(item.id)} danger ghost small>🗑️</Btn>
              </div>
            </div>
          </div>
        ))}
        {filteredMenu.length === 0 && <div style={{ gridColumn:'1/-1', textAlign:'center', padding:48, color:'#5c5955', fontSize:13 }}>Noch keine Gerichte. Klicke auf "+ Gericht".</div>}
      </div>

      {/* Modal */}
      {modal && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111110',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:480,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto' }}>
            <div style={{ padding:'20px 24px', borderBottom:'1px solid rgba(255,255,255,0.06)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontSize:16, fontWeight:700, color:'#f0ede8' }}>{modal.type==='category' ? (modal.data?'Kategorie bearbeiten':'Kategorie hinzufügen') : (modal.data?'Gericht bearbeiten':'Gericht hinzufügen')}</div>
              <button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button>
            </div>
            <div style={{ padding:24 }}>
              {modal.type === 'category' ? (
                <>
                  <div style={{ marginBottom:16 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Name</div><Inp value={form.name||''} onChange={v=>setForm(p=>({...p,name:v}))} placeholder="z.B. Pizza" /></div>
                </>
              ) : (
                <>
                  <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Name *</div><Inp value={form.name||''} onChange={v=>setForm(p=>({...p,name:v}))} placeholder="z.B. Margherita" /></div>
                  <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Beschreibung</div><textarea value={form.description||''} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Kurze Beschreibung..." style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',resize:'none',minHeight:60 }} /></div>
                  <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12 }}>
                    <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Preis € *</div><Inp value={form.price||''} onChange={v=>setForm(p=>({...p,price:v}))} placeholder="10.90" type="number" /></div>
                    <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Kategorie</div>
                      <select value={form.category_id||''} onChange={e=>setForm(p=>({...p,category_id:e.target.value}))} style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}>
                        <option value="">Keine</option>
                        {cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Allergene (komma-getrennt)</div><Inp value={form.allergens||''} onChange={v=>setForm(p=>({...p,allergens:v}))} placeholder="Gluten, Milch, Eier" /></div>
                  <div style={{ marginBottom:16 }}>
                    <div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Bild</div>
                    <input type="file" accept="image/*" onChange={e=>setImageFile(e.target.files[0])} style={{ fontSize:12,color:'#9b9690' }} />
                    {(imageFile||modal.data?.image_url)&&<div style={{ marginTop:8,width:80,height:60,borderRadius:8,overflow:'hidden',background:'rgba(255,255,255,0.04)' }}><img src={imageFile?URL.createObjectURL(imageFile):modal.data?.image_url} style={{ width:'100%',height:'100%',objectFit:'cover' }} /></div>}
                  </div>
                  <label style={{ display:'flex',alignItems:'center',gap:8,cursor:'pointer',marginBottom:16 }}>
                    <input type="checkbox" checked={form.is_available!==false} onChange={e=>setForm(p=>({...p,is_available:e.target.checked}))} />
                    <span style={{ fontSize:13,color:'#9b9690' }}>Verfügbar</span>
                  </label>
                </>
              )}
              <div style={{ display:'flex',gap:10,justifyContent:'flex-end',paddingTop:16,borderTop:'1px solid rgba(255,255,255,0.06)' }}>
                <Btn onClick={()=>setModal(null)} ghost>Abbrechen</Btn>
                <Btn onClick={modal.type==='category'?saveCat:saveItem} loading={saving}>Speichern</Btn>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
