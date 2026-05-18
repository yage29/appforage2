import { useState, useEffect } from 'react'
import { useTenant } from '../../hooks/useTenant'
import { getLoyaltyCard, createLoyaltyCard } from '../../lib/supabase'
import { supabase } from '../../lib/supabase'
import toast, { Toaster } from 'react-hot-toast'
export default function LoyaltyApp() {
  const { tenant, loading } = useTenant()
  const [card, setCard] = useState(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [searching, setSearching] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [showRegister, setShowRegister] = useState(false)
  const [transactions, setTransactions] = useState([])
  const accent = tenant?.primary_color || '#f59e0b'
  const settings = tenant?.settings || {}
  const maxStamps = settings.stamps_per_reward || 10
  const rewardText = settings.reward_text || 'Gratis-Produkt deiner Wahl'

  const findCard = async () => {
    if (!email.includes('@')) { toast.error('Gültige E-Mail eingeben'); return }
    setSearching(true)
    try {
      const c = await getLoyaltyCard(tenant.id, email.trim())
      if (c) {
        setCard(c)
        // Transaktionshistorie laden
        const { data: txs } = await supabase.from('loyalty_transactions')
          .select('*').eq('card_id', c.id).order('created_at', { ascending: false }).limit(20)
        setTransactions(txs || [])
      }
      else setShowRegister(true)
    } catch (e) { toast.error(e.message) }
    setSearching(false)
  }

  const register = async () => {
    if (!name.trim()) { toast.error('Name eingeben'); return }
    setRegistering(true)
    try { const c = await createLoyaltyCard(tenant.id, email.trim(), name.trim()); setCard(c); setShowRegister(false) }
    catch (e) { toast.error(e.message) }
    setRegistering(false)
  }

  if (loading) return <div style={{ minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center' }}><div style={{ width:28,height:28,border:`3px solid ${accent}`,borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>

  return (
    <div style={{ maxWidth:430,margin:'0 auto',minHeight:'100vh',fontFamily:'DM Sans,sans-serif',background:'#f5f2ee' }}>
      <Toaster position="bottom-center" /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ background:'#1c1b18',color:'#fff',padding:'28px 20px',textAlign:'center' }}>
        {tenant?.logo_url&&<img src={tenant.logo_url} style={{ width:52,height:52,borderRadius:12,objectFit:'cover',marginBottom:10 }} />}
        <h1 style={{ fontSize:22,fontWeight:800,marginBottom:4 }}>{tenant?.name}</h1>
        <p style={{ fontSize:14,color:'rgba(255,255,255,0.5)' }}>Dein Treueprogramm</p>
      </div>
      {!card ? (
        <div style={{ padding:24 }}>
          {!showRegister ? (
            <div>
              <h2 style={{ fontSize:18,fontWeight:700,marginBottom:6,textAlign:'center' }}>Treuekarte abrufen</h2>
              <p style={{ fontSize:14,color:'#6b6560',textAlign:'center',marginBottom:24 }}>Sammle Stempel und erhalte Belohnungen</p>
              <div style={{ marginBottom:14 }}><div style={{ fontSize:12,color:'#6b6560',marginBottom:6 }}>Deine E-Mail</div><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="max@gmail.com" onKeyDown={e=>e.key==='Enter'&&findCard()} style={{ width:'100%',background:'#fff',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:12,padding:'12px 14px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} /></div>
              <button onClick={findCard} disabled={searching} style={{ width:'100%',background:accent,color:'#fff',border:'none',borderRadius:13,padding:'14px',fontSize:15,fontWeight:700,fontFamily:'DM Sans,sans-serif',cursor:'pointer' }}>{searching?'Suche…':'Karte abrufen →'}</button>
            </div>
          ) : (
            <div>
              <h2 style={{ fontSize:18,fontWeight:700,marginBottom:6,textAlign:'center' }}>Neu registrieren</h2>
              <p style={{ fontSize:14,color:'#6b6560',textAlign:'center',marginBottom:24 }}>Erstelle deine digitale Treuekarte</p>
              <div style={{ marginBottom:14 }}><div style={{ fontSize:12,color:'#6b6560',marginBottom:6 }}>Name</div><input value={name} onChange={e=>setName(e.target.value)} placeholder="Max Mustermann" style={{ width:'100%',background:'#fff',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:12,padding:'12px 14px',fontSize:14,fontFamily:'DM Sans,sans-serif',outline:'none' }} /></div>
              <div style={{ marginBottom:20,background:`${accent}12`,border:`1px solid ${accent}33`,borderRadius:12,padding:14 }}><div style={{ fontSize:13,color:'#18160f' }}>📧 {email}</div></div>
              <button onClick={register} disabled={registering} style={{ width:'100%',background:accent,color:'#fff',border:'none',borderRadius:13,padding:'14px',fontSize:15,fontWeight:700,fontFamily:'DM Sans,sans-serif',cursor:'pointer',marginBottom:10 }}>{registering?'Wird erstellt…':'Treuekarte erstellen'}</button>
              <button onClick={()=>setShowRegister(false)} style={{ width:'100%',background:'none',border:'none',padding:'12px',fontSize:14,color:'#6b6560',cursor:'pointer',fontFamily:'DM Sans,sans-serif' }}>← Zurück</button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding:24 }}>
          <div style={{ background:'linear-gradient(135deg, #1c1b18, #2d2c28)',borderRadius:20,padding:24,marginBottom:20,color:'#fff' }}>
            <div style={{ fontSize:14,color:'rgba(255,255,255,0.5)',marginBottom:4 }}>Willkommen zurück</div>
            <div style={{ fontSize:22,fontWeight:800,marginBottom:16 }}>{card.customer_name}</div>
              {/* QR-Code zum Scannen beim Einlösen */}
              <div style={{ textAlign:'center', margin:'16px 0', padding:'16px', background:'rgba(255,255,255,0.06)', borderRadius:14 }}>
                <div style={{ fontSize:11, color:'rgba(255,255,255,0.4)', marginBottom:10, letterSpacing:'0.08em' }}>DEIN PERSÖNLICHER QR-CODE</div>
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&bgcolor=111118&color=f0ede8&data=${encodeURIComponent(card.id)}`}
                  alt="QR Code"
                  style={{ borderRadius:10, display:'block', margin:'0 auto', width:150, height:150 }}
                />
                <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:8 }}>Beim Besuch scannen lassen</div>
              </div>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:10,marginBottom:20 }}>
              {[['Stempel',card.stamps||0,'🎯'],[`von ${maxStamps}`,'',''],['Besuche',card.total_visits||0,'🏆']].map(([label,val,icon],i)=> i===1?null:<div key={i} style={{ textAlign:'center',background:'rgba(255,255,255,0.08)',borderRadius:12,padding:'12px 8px' }}><div style={{ fontSize:24 }}>{icon}</div><div style={{ fontSize:20,fontWeight:800,marginTop:4 }}>{val}</div><div style={{ fontSize:10,color:'rgba(255,255,255,0.5)',marginTop:2 }}>{label}</div></div>).filter(Boolean)}
            </div>
            {/* Stempel-Anzeige */}
            <div style={{ display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:8 }}>
              {Array.from({length:maxStamps},(_,i)=>(
                <div key={i} style={{ aspect:'1',borderRadius:10,background:i<(card.stamps||0)?accent:'rgba(255,255,255,0.1)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18 }}>
                  {i<(card.stamps||0)?'⭐':'○'}
                </div>
              ))}
            </div>
          </div>
          <div style={{ background:'#fff',borderRadius:16,padding:16,boxShadow:'0 2px 12px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize:15,fontWeight:700,marginBottom:6 }}>🎁 Deine Belohnung</div>
            <div style={{ fontSize:14,color:'#6b6560',marginBottom:12 }}>{rewardText}</div>
            <div style={{ background:'#f5f2ee',borderRadius:10,padding:'10px 14px',fontSize:13,color:'#6b6560' }}>
              Noch {Math.max(0,maxStamps-(card.stamps||0))} Stempel bis zur nächsten Belohnung
            </div>
          </div>
          {/* Transaktionshistorie */}
          {transactions.length > 0 && (
            <div style={{ background:'#fff', borderRadius:16, padding:16, boxShadow:'0 2px 12px rgba(0,0,0,0.06)', marginTop:16 }}>
              <div style={{ fontSize:14, fontWeight:700, marginBottom:12 }}>📋 Deine Aktivität</div>
              {transactions.slice(0,8).map(t => (
                <div key={t.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:'1px solid rgba(0,0,0,0.05)' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div style={{ width:28, height:28, borderRadius:'50%', background:`${accent}15`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:12 }}>
                      {t.type==='stamp'?'⭐':t.type==='redeem'?'🎁':t.type==='bonus'?'🎉':'⏰'}
                    </div>
                    <div>
                      <div style={{ fontSize:12, fontWeight:500 }}>{t.description || (t.type==='stamp'?'Stempel erhalten':t.type==='redeem'?'Belohnung eingelöst':'Bonus')}</div>
                      <div style={{ fontSize:10, color:'#b0aaa3' }}>{new Date(t.created_at).toLocaleDateString('de', { day:'2-digit', month:'short', year:'numeric' })}</div>
                    </div>
                  </div>
                  {t.stamps > 0 && <span style={{ fontSize:12, fontWeight:700, color:accent }}>+{t.stamps} ⭐</span>}
                </div>
              ))}
            </div>
          )}
          <button onClick={()=>setCard(null)} style={{ width:'100%',background:'none',border:'1.5px solid rgba(0,0,0,0.1)',borderRadius:13,padding:'12px',fontSize:13,color:'#6b6560',cursor:'pointer',fontFamily:'DM Sans,sans-serif',marginTop:16 }}>Andere Karte abrufen</button>
        </div>
      )}
    </div>
  )
}
