import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { signOut, updateTenant } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
const AC = '#f59e0b'
export default function LoyaltyAdminApp() {
  const { tenant } = useTenant()
  const [tab, setTab] = useState('cards')
  const [cards, setCards] = useState([])
  const [settings, setSettings] = useState({ stamps_per_reward:10, reward_text:'Gratis-Produkt deiner Wahl', points_per_visit:10 })
  const [saving, setSaving] = useState(false)
  const [scanEmail, setScanEmail] = useState('')
  const [scanCard, setScanCard] = useState(null)
  useEffect(() => { if(tenant?.id) { loadCards(); if(tenant.settings) setSettings(s=>({...s,...tenant.settings})) } }, [tenant?.id])
  const loadCards = async () => {
    const { data } = await supabase.from('loyalty_cards').select('*').eq('tenant_id', tenant.id).order('stamps', { ascending: false })
    setCards(data || [])
  }
  const findCard = async () => {
    if (!scanEmail.includes('@')) { toast.error('Gültige E-Mail eingeben'); return }
    const { data } = await supabase.from('loyalty_cards').select('*').eq('tenant_id', tenant.id).eq('customer_email', scanEmail).maybeSingle()
    if (!data) { toast.error('Kein Kundenkonto gefunden'); setScanCard(null); return }
    setScanCard(data)
  }
  const addStamp = async () => {
    if (!scanCard) return
    const newStamps = (scanCard.stamps||0) + 1
    const reward = newStamps >= settings.stamps_per_reward
    const finalStamps = reward ? 0 : newStamps
    await supabase.from('loyalty_cards').update({ stamps: finalStamps, total_visits: (scanCard.total_visits||0)+1 }).eq('id', scanCard.id)
    await supabase.from('loyalty_transactions').insert({ tenant_id: tenant.id, card_id: scanCard.id, type: 'stamp', stamps: 1, description: reward ? 'Stempel + Belohnung!' : 'Stempel' })
    setScanCard(p => ({ ...p, stamps: finalStamps, total_visits: (p.total_visits||0)+1 }))
    await loadCards()
    if (reward) toast.success(`🎉 Belohnung freigeschaltet! ${settings.reward_text}`)
    else toast.success(`⭐ Stempel vergeben! (${finalStamps}/${settings.stamps_per_reward})`)
  }
  const saveSettings = async () => {
    setSaving(true)
    try { await updateTenant(tenant.id, { settings: { ...(tenant.settings||{}), ...settings } }); toast.success('Einstellungen gespeichert') }
    catch(e) { toast.error(e.message) }
    setSaving(false)
  }
  if (!tenant) return <div style={{ minHeight:'100vh',background:'#0a0a0f',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontFamily:'DM Sans,sans-serif' }}>Laden…</div>
  return (
    <div style={{ display:'flex',minHeight:'100vh',background:'#0a0a0f',fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:200,background:'#111118',borderRight:'1px solid rgba(255,255,255,0.07)',display:'flex',flexDirection:'column',position:'fixed',top:0,bottom:0 }}>
        <div style={{ padding:'18px 14px',borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {tenant.logo_url&&<img src={tenant.logo_url} style={{ width:32,height:32,borderRadius:8,objectFit:'cover',marginBottom:8 }} />}
          <div style={{ fontSize:13,fontWeight:700,color:'#f0ede8' }}>{tenant.name}</div>
          <div style={{ fontSize:10,color:'#5c5955' }}>Treue Admin</div>
        </div>
        <nav style={{ flex:1,padding:'10px 8px' }}>
          {[['cards','👥','Kunden'],['scan','⭐','Stempel vergeben'],['settings','⚙️','Einstellungen']].map(([k,i,l])=>(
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
        {tab==='cards'&&(
          <div>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>Kundenkarten ({cards.length})</h1>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:20 }}>
              {[['👥','Kunden',cards.length],['⭐','Ø Stempel',(cards.reduce((s,c)=>s+(c.stamps||0),0)/Math.max(cards.length,1)).toFixed(1)],['🏆','Ø Besuche',(cards.reduce((s,c)=>s+(c.total_visits||0),0)/Math.max(cards.length,1)).toFixed(1)],['🎁','Bis Belohnung',settings.stamps_per_reward]].map(([i,l,v])=>(
                <div key={l} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:16,textAlign:'center' }}>
                  <div style={{ fontSize:22,marginBottom:6 }}>{i}</div><div style={{ fontSize:20,fontWeight:700,color:'#f0ede8' }}>{v}</div><div style={{ fontSize:11,color:'#5c5955' }}>{l}</div>
                </div>
              ))}
            </div>
            {cards.map(c=>(
              <div key={c.id} style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:12,padding:16,marginBottom:10,display:'flex',alignItems:'center',gap:14 }}>
                <div style={{ width:40,height:40,borderRadius:'50%',background:`${AC}22`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,fontWeight:700,color:AC,flexShrink:0 }}>{(c.customer_name||c.customer_email||'?')[0].toUpperCase()}</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:14,fontWeight:500,color:'#f0ede8' }}>{c.customer_name||'Unbekannt'}</div>
                  <div style={{ fontSize:12,color:'#5c5955' }}>{c.customer_email} · {c.total_visits||0} Besuche</div>
                </div>
                <div style={{ display:'flex',gap:4 }}>
                  {Array.from({length:settings.stamps_per_reward},(_,i)=>(
                    <div key={i} style={{ width:14,height:14,borderRadius:'50%',background:i<(c.stamps||0)?AC:'rgba(255,255,255,0.1)' }} />
                  ))}
                </div>
                <div style={{ fontSize:14,fontWeight:700,color:AC }}>{c.stamps||0}/{settings.stamps_per_reward}</div>
              </div>
            ))}
            {cards.length===0&&<div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:40,textAlign:'center',color:'#5c5955' }}>Noch keine Kundenkarten</div>}
          </div>
        )}
        {tab==='scan'&&(
          <div style={{ maxWidth:480 }}>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:8 }}>Stempel vergeben</h1>
            <p style={{ fontSize:14,color:'#5c5955',marginBottom:20 }}>Kunde gibt seine E-Mail oder zeigt QR-Code — du vergibst den Stempel.</p>
            <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:24,marginBottom:16 }}>
              <div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>Kunden-E-Mail</div>
              <div style={{ display:'flex',gap:8 }}>
                <input value={scanEmail} onChange={e=>setScanEmail(e.target.value)} placeholder="kunde@email.de" onKeyDown={e=>e.key==='Enter'&&findCard()}
                  style={{ flex:1,background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'10px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                <button onClick={findCard} style={{ background:AC,color:'#000',border:'none',borderRadius:9,padding:'10px 16px',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>Suchen</button>
              </div>
            </div>
            {scanCard&&(
              <div style={{ background:'#111118',border:`2px solid ${AC}33`,borderRadius:14,padding:24,textAlign:'center' }}>
                <div style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:4 }}>{scanCard.customer_name||scanCard.customer_email}</div>
                <div style={{ fontSize:14,color:'#5c5955',marginBottom:20 }}>{scanCard.total_visits||0} Besuche insgesamt</div>
                <div style={{ display:'flex',justifyContent:'center',gap:8,flexWrap:'wrap',marginBottom:20 }}>
                  {Array.from({length:settings.stamps_per_reward},(_,i)=>(
                    <div key={i} style={{ width:36,height:36,borderRadius:'50%',background:i<(scanCard.stamps||0)?AC:'rgba(255,255,255,0.1)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16 }}>{i<(scanCard.stamps||0)?'⭐':''}</div>
                  ))}
                </div>
                <div style={{ fontSize:15,color:'#9b9690',marginBottom:20 }}>{scanCard.stamps||0} von {settings.stamps_per_reward} Stempeln</div>
                {(scanCard.stamps||0) >= settings.stamps_per_reward-1 && <div style={{ background:'rgba(240,165,0,0.1)',border:'1px solid rgba(240,165,0,0.25)',borderRadius:10,padding:'10px',fontSize:13,color:'#f0a500',marginBottom:14 }}>🎁 Belohnung bereit: {settings.reward_text}</div>}
                <button onClick={addStamp} style={{ width:'100%',background:AC,color:'#000',border:'none',borderRadius:12,padding:'14px',fontSize:16,fontWeight:700,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>⭐ Stempel vergeben</button>
              </div>
            )}
          </div>
        )}
        {tab==='settings'&&(
          <div style={{ maxWidth:480 }}>
            <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',marginBottom:20 }}>Einstellungen</h1>

            <div style={{ marginBottom:16 }}><div style={{ fontSize:14, fontWeight:700, color:'#f0ede8', marginBottom:12 }}>📱 App-QR-Code</div><QRCodeSection tenant={tenant} /></div>
            <div style={{ background:'#111118',border:'1px solid rgba(255,255,255,0.07)',borderRadius:14,padding:24 }}>
              {[['stamps_per_reward','Stempel bis zur Belohnung','10'],['reward_text','Belohnungs-Text','Gratis-Produkt deiner Wahl'],['points_per_visit','Punkte pro Besuch','10']].map(([k,l,p])=>(
                <div key={k} style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12,color:'#9b9690',marginBottom:6 }}>{l}</div>
                  <input value={settings[k]||''} onChange={e=>setSettings(s=>({...s,[k]:e.target.value}))} placeholder={p}
                    style={{ width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'10px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none' }} />
                </div>
              ))}
              <button onClick={saveSettings} disabled={saving} style={{ width:'100%',background:AC,color:'#000',border:'none',borderRadius:12,padding:'13px',fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>{saving?'Wird gespeichert…':'Einstellungen speichern'}</button>
            </div>
          </div>
        )}
      </div>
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
