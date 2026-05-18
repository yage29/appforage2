import { useState } from 'react'

// Stripe Payment Modal
// Nutzt Stripe Payment Links oder hosted Checkout - kein Stripe.js nötig
export function StripePaymentModal({ amount, description, tenantId, onSuccess, onClose, primaryColor = '#7c3aed' }) {
  const [method, setMethod] = useState('card') // card | cash | invoice
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cardData, setCardData] = useState({ name: '', email: '' })

  const fmt = n => `€ ${Number(n).toFixed(2)}`

  const handlePay = async () => {
    if (method === 'cash') { onSuccess({ method: 'cash' }); return }

    if (!cardData.name || !cardData.email.includes('@')) {
      setError('Name und E-Mail eingeben'); return
    }

    setLoading(true)
    setError('')

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      const res = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          product_type: 'payment',
          business_name: description,
          email: cardData.email,
          slug: tenantId,
          amount_cents: Math.round(amount * 100),
          description,
        })
      })

      const data = await res.json()
      if (data.url) {
        // Weiterleitung zu Stripe Hosted Checkout
        window.location.href = data.url
      } else {
        throw new Error(data.error || 'Zahlung fehlgeschlagen')
      }
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  const inp = {
    width: '100%',
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 10,
    padding: '12px 14px',
    fontSize: 14,
    color: '#f0ede8',
    fontFamily: 'DM Sans,sans-serif',
    outline: 'none',
  }

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:500, display:'flex', alignItems:'flex-end', justifyContent:'center' }}
    >
      <div style={{ background:'#111118', borderRadius:'20px 20px 0 0', width:'100%', maxWidth:440, padding:28, fontFamily:'DM Sans,sans-serif' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <div>
            <div style={{ fontSize:18, fontWeight:800, color:'#f0ede8' }}>Zahlung</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.4)', marginTop:2 }}>{description}</div>
          </div>
          <div style={{ fontSize:22, fontWeight:900, color: primaryColor }}>{fmt(amount)}</div>
        </div>

        {/* Zahlungsmethode wählen */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:20 }}>
          {[['card','💳 Karte'],['cash','💵 Bar/vor Ort']].map(([k,l]) => (
            <button key={k} onClick={() => setMethod(k)}
              style={{ padding:'12px', borderRadius:12, border:`1.5px solid ${method===k?primaryColor:'rgba(255,255,255,0.1)'}`, background:method===k?`${primaryColor}18`:'transparent', color:method===k?primaryColor:'rgba(255,255,255,0.5)', fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              {l}
            </button>
          ))}
        </div>

        {method === 'card' && (
          <>
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:6 }}>Name auf der Karte</div>
              <input value={cardData.name} onChange={e=>setCardData(p=>({...p,name:e.target.value}))} placeholder="Max Mustermann" style={inp} />
            </div>
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginBottom:6 }}>E-Mail (Quittung)</div>
              <input type="email" value={cardData.email} onChange={e=>setCardData(p=>({...p,email:e.target.value}))} placeholder="max@gmail.com" style={inp} />
            </div>
            <div style={{ background:'rgba(62,207,142,0.08)', border:'1px solid rgba(62,207,142,0.2)', borderRadius:10, padding:'10px 14px', fontSize:12, color:'#3ecf8e', marginBottom:16 }}>
              🔒 Sichere Zahlung via Stripe. Kartendaten werden direkt bei Stripe eingegeben.
            </div>
          </>
        )}

        {method === 'cash' && (
          <div style={{ background:'rgba(240,165,0,0.08)', border:'1px solid rgba(240,165,0,0.2)', borderRadius:10, padding:'12px 14px', fontSize:13, color:'#f0a500', marginBottom:16 }}>
            💵 Barzahlung bei Lieferung / vor Ort. Bitte exakten Betrag bereithalten.
          </div>
        )}

        {error && (
          <div style={{ background:'rgba(240,64,64,0.1)', border:'1px solid rgba(240,64,64,0.25)', borderRadius:10, padding:'10px 14px', fontSize:13, color:'#f04040', marginBottom:14 }}>{error}</div>
        )}

        <button onClick={handlePay} disabled={loading}
          style={{ width:'100%', background:loading?'rgba(255,255,255,0.1)':primaryColor, color: method==='cash'?'#000':'#fff', border:'none', borderRadius:14, padding:'16px', fontSize:16, fontWeight:800, cursor:loading?'not-allowed':'pointer', fontFamily:'DM Sans,sans-serif' }}>
          {loading ? 'Wird verarbeitet…' : method === 'card' ? `💳 Jetzt bezahlen ${fmt(amount)}` : `✅ Bestellung aufgeben`}
        </button>

        <button onClick={onClose} style={{ width:'100%', background:'none', border:'none', color:'rgba(255,255,255,0.3)', fontSize:14, cursor:'pointer', fontFamily:'DM Sans,sans-serif', marginTop:10 }}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}
