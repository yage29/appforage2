import { useState, useEffect } from 'react'
import { getPromoCodes, createPromoCode, updatePromoCode } from '../../lib/supabase'
import { Card, Btn, Inp, Badge, AC } from './_ui'
import toast from 'react-hot-toast'

export default function Promotions({ tenantId }) {
  const [codes, setCodes] = useState([])
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ name:'', code:'', type:'percent', value:'', min_order:'', max_uses:'' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { if(tenantId) getPromoCodes(tenantId).then(setCodes) }, [tenantId])

  const save = async () => {
    if (!form.code.trim() || !form.value) { toast.error('Code und Wert erforderlich'); return }
    setSaving(true)
    try {
      const created = await createPromoCode({ tenant_id:tenantId, name:form.name||form.code, code:form.code.toUpperCase().trim(), type:form.type, value:parseFloat(form.value), min_order:parseFloat(form.min_order)||0, max_uses:form.max_uses?parseInt(form.max_uses):null, is_active:true })
      setCodes(p=>[created,...p]); setModal(false); toast.success('Code erstellt')
    } catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  const toggle = async (code) => {
    try { await updatePromoCode(code.id, { is_active:!code.is_active }); setCodes(p=>p.map(c=>c.id===code.id?{...c,is_active:!c.is_active}:c)) } catch(e) { toast.error(e.message) }
  }

  return (
    <div>
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16 }}>
        <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',letterSpacing:'-0.02em' }}>Aktionen & Rabattcodes</h1>
        <Btn onClick={()=>setModal(true)}>+ Code erstellen</Btn>
      </div>
      <Card>
        {codes.length === 0 ? (
          <div style={{ textAlign:'center',padding:40,color:'#5c5955',fontSize:13 }}>Noch keine Rabattcodes</div>
        ) : codes.map(c => (
          <div key={c.id} style={{ display:'flex',alignItems:'center',gap:12,padding:'12px 0',borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
            <div style={{ flex:1 }}>
              <div style={{ display:'flex',alignItems:'center',gap:8,marginBottom:2 }}>
                <span style={{ fontSize:14,fontWeight:700,color:AC,fontFamily:'monospace' }}>{c.code}</span>
                <Badge color={c.is_active?'rgba(62,207,142,0.12)':'rgba(255,255,255,0.05)'} textColor={c.is_active?'#3ecf8e':'#5c5955'}>{c.is_active?'Aktiv':'Pausiert'}</Badge>
              </div>
              <div style={{ fontSize:12,color:'#5c5955' }}>
                {c.type==='percent'?`${c.value}% Rabatt`:c.type==='fixed'?`${c.value}€ Rabatt`:'Kostenlose Lieferung'}
                {c.min_order>0&&` · Mind. €${c.min_order}`}
                {c.max_uses&&` · ${c.used_count||0}/${c.max_uses} verwendet`}
              </div>
            </div>
            <Btn onClick={()=>toggle(c)} ghost small>{c.is_active?'Pausieren':'Aktivieren'}</Btn>
          </div>
        ))}
      </Card>
      {modal && (
        <div onClick={e=>e.target===e.currentTarget&&setModal(false)} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.8)',zIndex:300,display:'flex',alignItems:'center',justifyContent:'center',padding:20 }}>
          <div style={{ background:'#111110',border:'1px solid rgba(255,255,255,0.1)',borderRadius:18,width:420,maxWidth:'95vw',padding:24 }}>
            <div style={{ display:'flex',justifyContent:'space-between',marginBottom:20 }}><div style={{ fontSize:16,fontWeight:700,color:'#f0ede8' }}>Rabattcode erstellen</div><button onClick={()=>setModal(false)} style={{ background:'none',border:'none',color:'#5c5955',fontSize:22,cursor:'pointer' }}>×</button></div>
            {[['name','Name (intern)','Sommerkampagne','text'],['code','Code *','SOMMER20','text']].map(([k,l,p,t])=>(
              <div key={k} style={{ marginBottom:12 }}><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>{l}</div><Inp value={form[k]||''} onChange={v=>setForm(p=>({...p,[k]:k==='code'?v.toUpperCase():v}))} placeholder={p} type={t} /></div>
            ))}
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12 }}>
              <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Typ</div>
                <select value={form.type} onChange={e=>setForm(p=>({...p,type:e.target.value}))} style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }}>
                  <option value="percent">Prozent (%)</option><option value="fixed">Betrag (€)</option><option value="free_delivery">Kostenlose Lieferung</option>
                </select>
              </div>
              {form.type!=='free_delivery'&&<div><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Wert *</div><Inp value={form.value||''} onChange={v=>setForm(p=>({...p,value:v}))} placeholder={form.type==='percent'?'10':'5.00'} type="number" /></div>}
            </div>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:20 }}>
              <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Mindestbestellwert €</div><Inp value={form.min_order||''} onChange={v=>setForm(p=>({...p,min_order:v}))} placeholder="0" type="number" /></div>
              <div><div style={{ fontSize:12,color:'#9b9690',marginBottom:5 }}>Max. Verwendungen</div><Inp value={form.max_uses||''} onChange={v=>setForm(p=>({...p,max_uses:v}))} placeholder="Unbegrenzt" type="number" /></div>
            </div>
            <div style={{ display:'flex',gap:10,justifyContent:'flex-end' }}><Btn onClick={()=>setModal(false)} ghost>Abbrechen</Btn><Btn onClick={save} loading={saving}>Erstellen</Btn></div>
          </div>
        </div>
      )}
    </div>
  )
}
