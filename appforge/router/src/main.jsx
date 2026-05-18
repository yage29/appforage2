import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

const APP_URLS = {
  delivery: import.meta.env.VITE_APP_DELIVERY_URL,
  events:   import.meta.env.VITE_APP_EVENTS_URL,
  booking:  import.meta.env.VITE_APP_BOOKING_URL,
  table:    import.meta.env.VITE_APP_TABLE_URL,
  menu:     import.meta.env.VITE_APP_MENU_URL,
  loyalty:  import.meta.env.VITE_APP_LOYALTY_URL,
  shop:     import.meta.env.VITE_APP_SHOP_URL,
  fitness:  import.meta.env.VITE_APP_FITNESS_URL,
  crm:      import.meta.env.VITE_APP_CRM_URL,
}

// Alle möglichen Zustände
const STATES = {
  LOADING:      'loading',      // Tenant wird gesucht
  REDIRECTING:  'redirecting',  // Weiterleitung läuft
  PROVISIONING: 'provisioning', // Tenant wurde gerade gekauft, wird noch eingerichtet
  SUSPENDED:    'suspended',    // Zahlung fehlgeschlagen
  CANCELLED:    'cancelled',    // Abo gekündigt
  NOT_FOUND:    'not_found',    // Slug existiert nicht
  NO_APP:       'no_app',       // App-Typ nicht konfiguriert
  DB_ERROR:     'db_error',     // Supabase nicht erreichbar
  HOME:         'home',         // Hauptdomain ohne Subdomain
}

function Router() {
  const [state, setState] = useState(STATES.LOADING)
  const [tenant, setTenant] = useState(null)
  const [retries, setRetries] = useState(0)

  const getSlug = () => {
    const hostname = window.location.hostname
    const parts = hostname.split('.')
    // bella-italia.appforge.de → "bella-italia"
    // localhost → kein Slug
    if (parts.length < 3) return null
    return parts[0]
  }

  const route = async (attempt = 0) => {
    const slug = getSlug()

    // Hauptdomain ohne Subdomain → Marketplace
    if (!slug) {
      setState(STATES.HOME)
      const marketUrl = import.meta.env.VITE_MARKETPLACE_URL || 'https://appforge.de'
      setTimeout(() => window.location.href = marketUrl, 500)
      return
    }

    // Bekannte Systemdomains überspringen
    if (['www','app','api','admin','mail','smtp','ftp'].includes(slug)) {
      setState(STATES.NOT_FOUND)
      return
    }

    try {
      const { data: t, error } = await supabase
        .from('tenants')
        .select('id, product_type, status, name, logo_url, primary_color')
        .eq('slug', slug)
        .single()

      if (error) {
        // Supabase nicht erreichbar
        if (error.code === 'PGRST116' || error.message?.includes('JSON')) {
          // Tenant nicht gefunden
          setState(STATES.NOT_FOUND)
          return
        }
        // Echter DB-Fehler → retry
        if (attempt < 3) {
          setTimeout(() => route(attempt + 1), 2000)
          setRetries(attempt + 1)
          return
        }
        setState(STATES.DB_ERROR)
        return
      }

      setTenant(t)

      // Status-Behandlung
      switch (t.status) {
        case 'pending':
          // Gerade gekauft, Provisioning läuft noch
          // Automatisch alle 5 Sekunden nochmal prüfen
          setState(STATES.PROVISIONING)
          setTimeout(() => route(0), 5000)
          return

        case 'suspended':
          setState(STATES.SUSPENDED)
          return

        case 'cancelled':
          setState(STATES.CANCELLED)
          return

        case 'active':
          break // Weiter zur Weiterleitung

        default:
          setState(STATES.NOT_FOUND)
          return
      }

      // App-URL holen
      const targetBase = APP_URLS[t.product_type]
      if (!targetBase) {
        setState(STATES.NO_APP)
        console.error(`Keine URL konfiguriert für product_type: ${t.product_type}`)
        return
      }

      setState(STATES.REDIRECTING)

      // Weiterleitung mit Slug als Parameter
      const path = window.location.pathname
      const existingSearch = window.location.search
      const separator = existingSearch ? '&' : '?'
      const target = `${targetBase}${path}${existingSearch}${separator}slug=${slug}`
      window.location.replace(target)

    } catch (e) {
      console.error('Router Fehler:', e)
      if (attempt < 3) {
        setTimeout(() => route(attempt + 1), 2000)
        setRetries(attempt + 1)
      } else {
        setState(STATES.DB_ERROR)
      }
    }
  }

  useEffect(() => { route() }, [])

  const slug = getSlug()

  // UI für jeden Zustand
  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#06060a', fontFamily:'sans-serif', color:'#f0ede8', padding:24 }}>
      <div style={{ textAlign:'center', maxWidth:420 }}>

        {state === STATES.LOADING && (
          <>
            <div style={{ width:40, height:40, border:'3px solid #7c3aed', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 20px' }} />
            <div style={{ fontSize:16, color:'rgba(255,255,255,0.5)' }}>App wird geladen…</div>
            {retries > 0 && <div style={{ fontSize:12, color:'rgba(255,255,255,0.3)', marginTop:8 }}>Versuch {retries + 1}/4…</div>}
          </>
        )}

        {state === STATES.REDIRECTING && (
          <>
            <div style={{ width:40, height:40, border:'3px solid #3ecf8e', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 20px' }} />
            {tenant?.logo_url && <img src={tenant.logo_url} style={{ width:64, height:64, borderRadius:16, objectFit:'cover', margin:'0 auto 16px', display:'block' }} />}
            <div style={{ fontSize:18, fontWeight:700, marginBottom:8 }}>{tenant?.name}</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.4)' }}>Wird weitergeleitet…</div>
          </>
        )}

        {state === STATES.PROVISIONING && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>⏳</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>App wird eingerichtet</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.7, marginBottom:20 }}>
              Deine App wird gerade für dich konfiguriert.<br />
              Das dauert normalerweise weniger als 2 Minuten.
            </div>
            <div style={{ background:'rgba(124,58,237,0.1)', border:'1px solid rgba(124,58,237,0.25)', borderRadius:12, padding:'12px 16px', fontSize:13, color:'#a78bfa' }}>
              Diese Seite lädt automatisch neu wenn die App bereit ist.
            </div>
          </>
        )}

        {state === STATES.SUSPENDED && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>⚠️</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>App vorübergehend deaktiviert</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.7, marginBottom:20 }}>
              Es gab ein Problem mit der Zahlung für diese App.<br />
              Bitte kontaktiere den Anbieter.
            </div>
            <div style={{ background:'rgba(240,165,0,0.1)', border:'1px solid rgba(240,165,0,0.25)', borderRadius:12, padding:'12px 16px', fontSize:13, color:'#f0a500' }}>
              Falls du der Inhaber bist: Prüfe deine Zahlungsmethode und kontaktiere support@appforge.de
            </div>
          </>
        )}

        {state === STATES.CANCELLED && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>❌</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>App nicht mehr aktiv</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.7 }}>
              Das Abonnement für diese App wurde gekündigt.
            </div>
          </>
        )}

        {state === STATES.NOT_FOUND && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>🔍</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>App nicht gefunden</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.7, marginBottom:20 }}>
              Die App <strong style={{ color:'#f0ede8' }}>{slug}</strong> existiert nicht.
            </div>
            <a href={import.meta.env.VITE_MARKETPLACE_URL || 'https://appforge.de'} style={{ background:'#7c3aed', color:'#fff', borderRadius:12, padding:'12px 24px', textDecoration:'none', fontSize:14, fontWeight:600 }}>
              Eigene App erstellen →
            </a>
          </>
        )}

        {state === STATES.NO_APP && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>🔧</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>Konfigurationsfehler</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)' }}>
              Diese App ist noch nicht vollständig konfiguriert. Bitte wende dich an support@appforge.de
            </div>
          </>
        )}

        {state === STATES.DB_ERROR && (
          <>
            <div style={{ fontSize:56, marginBottom:16 }}>🌐</div>
            <div style={{ fontSize:20, fontWeight:700, marginBottom:8 }}>Verbindungsfehler</div>
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.7, marginBottom:20 }}>
              Die App konnte nicht geladen werden.<br />Bitte versuche es in wenigen Minuten erneut.
            </div>
            <button onClick={() => { setState(STATES.LOADING); setRetries(0); route(0) }}
              style={{ background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.15)', color:'#f0ede8', borderRadius:12, padding:'12px 24px', fontSize:14, fontWeight:600, cursor:'pointer' }}>
              ↻ Erneut versuchen
            </button>
          </>
        )}

        {state === STATES.HOME && (
          <>
            <div style={{ width:40, height:40, border:'3px solid #7c3aed', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 20px' }} />
            <div style={{ fontSize:14, color:'rgba(255,255,255,0.4)' }}>Weiterleitung…</div>
          </>
        )}

      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Router />)
