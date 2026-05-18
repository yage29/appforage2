import { useState, useEffect } from 'react'
import { getDrivers, createDriver, updateDriver, deleteDriver, assignDriver } from '../../lib/supabase'
import { Card, Btn, Inp, AC } from './_ui'
import toast from 'react-hot-toast'

const hashPassword = async (pass) => {
  const enc = new TextEncoder().encode(pass)
  const hash = await crypto.subtle.digest('SHA-256', enc)
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2,'0')).join('')
}

export default function Delivery({ tenantId, orders, setOrders }) {
  const [drivers, setDrivers] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name:'', username:'', password:'', phone:'', vehicle:'Auto' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { if(tenantId) getDrivers(tenantId).then(setDrivers) }, [tenantId])

  const openModal = (d=null) => { setForm(d?{name:d.name,username:d.username,password:'',phone:d.phone||'',vehicle:d.vehicle||'Auto'}:{name:'',username:'',password:'',phone:'',vehicle:'Auto'}); setModal(d||'new') }

  const save = async () => {
    if (!form.name.trim()) { toast.error('Name erforderlich'); return }
    if (!modal.id && !form.username.trim()) { toast.error('Benutzername erforderlich'); return }
    if (!modal.id && !form.password) { toast.error('Passwort erforderlich'); return }
    setSaving(true)
    try {
      if (modal.id) {
        const updates = { name:form.name.trim(), phone:form.phone||'', vehicle:form.vehicle }
        if (form.password) { updates.password_hash = await hashPassword(form.password); updates.username = form.username.trim().toLowerCase() || modal.username }
        const updated = await updateDriver(modal.id, updates)
        setDrivers(p => p.map(d => d.id===modal.id?{...d,...updated}:d))
      } else {
        const created = await createDriver({ tenant_id:tenantId, name:form.name.trim(), username:form.username.trim().toLowerCase(), password_hash:await hashPassword(form.password), phone:form.phone||'', vehicle:form.vehicle })
        setDrivers(p => [...p, created])
      }
      setModal(null); toast.success('Gespeichert')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const del = async (d) => {
    if (!confirm(`Fahrer "${d.name}" löschen?`)) return
    try { await deleteDriver(d.id); setDrivers(p=>p.filter(x=>x.id!==d.id)); toast.success('Gelöscht') } catch(e) { toast.error(e.message) }
  }

  const doAssign = async (orderId, driverId) => {
    try { const updated = await assignDriver(orderId, driverId); setOrders(p=>p.map(o=>o.id===orderId?updated:o)); toast.success('Fahrer zugewiesen') } catch(e) { toast.error(e.message) }
  }

  const readyOrders = orders.filter(o => ['confirmed','preparing','ready'].includes(o.status) && !o.driver_id)

  return (
    <div>
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16 }}>
        <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',letterSpacing:'-0.02em' }}>Lieferung & Fahrer</h1>
        <Btn onClick={() => openModal()}>+ Fahrer anlegen</Btn>
      </div>

      {readyOrders.length > 0 && (
        <Card title={`🔔 ${readyOrders.length} Bestellung${readyOrders.length>1?'en':''} ohne Fahrer`}>
          {readyOrders.map(o => (
            <div key={o.id} style={{ display:'flex',alignItems:'center',gap:12,padding:'10px 0',borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13,fontWeight:500,color:'#f0ede8' }}>#{o.order_number} — {o.customer_name}</div>
                <div style={{ fontSize:11,color:'#5c5955' }}>{o.delivery_street}</div>
              </div>
              <select onChange={e=>e.target.value&&doAssign(o.id,e.target.value)} defaultValue="" style={{ background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'7px 10px',fontSize:12,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',cursor:'pointer' }}>
                <option value="">Fahrer wählen…</option>
                {drivers.map(d=><option key={d.id} value={d.id}>{d.name} {d.is_online?'🟢':'⚫'}</option>)}
              </select>
            </div>
          ))}
        </Card>
      )}

      <Card title={`🛵 Fahrer (${drivers.length})`}>
        {drivers.length === 0 ? (
          <div style={{ textAlign:'center',padding:32,color:'#5c5955',fontSize:13 }}>
            Noch keine Fahrer. Klicke "+ Fahrer anlegen".<br />
            <div style={{ marginTop:12,fontSize:12 }}>Fahrer-Login: <span style={{ color:AC }}>deine-app.de/driver</span></div>
          </div>
        ) : drivers.map(d => (
          <div key={d.id} style={{ display:'flex',alignItems:'center',gap:12,padding:'11px 0',borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
            <div style={{ width:36,height:36,borderRadius:'50%',background:'rgba(255,255,255,0.06)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,fontWeight:700,color:'#9b9690',flexShrink:0 }}>{d.name[0].toUpperCase()}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13,fontWeight:500,color:'#f0ede8' }}>{d.name}</div>
              <div style={{ fontSize:11,color:'#5c5955' }}>@{d.username} · {d.vehicle}{d.phone?` · ${d.phone}`:''}</div>
            </div>
            <span style={{ fontSize:11,fontWeight:600,color:d.is_online?'#3ecf8e':'#5c5955' }}>{d.is_online?'● Online':''}</span>
            <button onClick={()=>openModal(d)} style={{ background:'none',border:'none',color:'#5c5955',cursor:'pointer',fontSize:14 }}>✏️</button>
            <button onClick={()=>del(d)} style={{ background:'none',border:'none',color:'rgba(240,64,64,0.6)',cursor:'pointer',fontSize:14 }}>🗑️</button>
          </div>
        ))}
        {drivers.length > 0 && (
          <div style={{ marginTop:14,background:'rgba(240,165,0,0.07)',border:'1px solid rgba(240,165,0,0.15)',borderRadius:10,padding:'11px 14px',fontSize:12,color:'#9b9690',lineHeight:1.6 }}>
            Fahrer-Login URL: <strong style={{color:AC}}>deine-app.de/driver</strong><br/>
            Fahrer gibt Benutzername + Passwort ein — fertig.
          </div>
        )}
      </Card>

      {modal && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(null)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111110',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:440,maxWidth:'95vw' }}>
            <div style={{ padding:'20px 24px',borderBottom:'1px solid rgba(255,255,255,0.06)',display:'flex',justifyContent:'space-between' }}>
              <div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>{modal.id?'Fahrer bearbeiten':'Fahrer anlegen'}</div>
              <button onClick={()=>setModal(null)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button>
            </div>
            <div style={{ padding:24 }}>
              <div style={{ background:'rgba(240,165,0,0.07)',border:'1px solid rgba(240,165,0,0.15)',borderRadius:10,padding:'11px 14px',fontSize:12,color:'#9b9690',marginBottom:16,lineHeight:1.6 }}>
                Du legst Benutzername und Passwort fest. Der Fahrer loggt sich damit auf <strong style={{color:AC}}>/driver</strong> ein.
              </div>
              {[['name','Name *','Max Mustermann','text'],['username',modal.id?'Benutzername (leer = unverändert)':'Benutzername *','marco','text'],['password',modal.id?'Passwort (leer = unverändert)':'Passwort *','••••••••','password'],['phone','Telefon','+49 171 …','tel']].map(([k,l,p,t]) => (
                <div key={k} style={{ marginBottom:12 }}>
                  <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div>
                  <Inp value={form[k]||''} onChange={v=>setForm(prev=>({...prev,[k]:k==='username'?v.toLowerCase().replace(/[^a-z0-9_]/g,''):v}))} placeholder={p} type={t} />
                </div>
              ))}
              <div style={{ marginBottom:20 }}>
                <div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Fahrzeug</div>
                <select value={form.vehicle} onChange={e=>setForm(p=>({...p,vehicle:e.target.value}))} style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}>
                  {['Auto','Motorrad','Fahrrad','E-Bike','E-Scooter'].map(v=><option key={v}>{v}</option>)}
                </select>
              </div>
              <div style={{ display:'flex',gap:10,justifyContent:'flex-end',paddingTop:16,borderTop:'1px solid rgba(255,255,255,0.06)' }}>
                <Btn onClick={()=>setModal(null)} ghost>Abbrechen</Btn>
                <Btn onClick={save} loading={saving}>Speichern</Btn>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
