
import React from 'react'

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('App Fehler:', error, info)
    // Sentry
    if (window.Sentry) window.Sentry.captureException(error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee', fontFamily:'DM Sans,sans-serif', padding:24, textAlign:'center' }}>
          <div>
            <div style={{ fontSize:56, marginBottom:16 }}>⚠️</div>
            <h2 style={{ fontSize:20, fontWeight:700, marginBottom:8, color:'#18160f' }}>Ein Fehler ist aufgetreten</h2>
            <p style={{ fontSize:14, color:'#6b6560', marginBottom:24, lineHeight:1.6 }}>
              Die App hat einen unerwarteten Fehler. Bitte lade die Seite neu.
            </p>
            <button onClick={() => window.location.reload()}
              style={{ background:'#e8420a', color:'#fff', border:'none', borderRadius:12, padding:'12px 28px', fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>
              Seite neu laden
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
