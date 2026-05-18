import { useState } from 'react'
import { signIn, supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'

export default function AdminLogin() {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [loading, setLoading] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)

  const inp = { width:'100%', background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.14)', borderRadius:12, padding:'13px 15px', fontSize:14, color:'#f0ede8', outline:'none', fontFamily:'DM Sans,sans-serif' }

  const login = async (e) => {
    e.preventDefault()
    if (!email || !pass) return
    setLoading(true)
    const { error } = await signIn(email, pass)
    if (error) { toast.error('E-Mail oder Passwort falsch'); setLoading(false) }
    else window.location.href = '/admin'
  }

  const resetPassword = async () => {
    if (!resetEmail.includes('@')) { toast.error('Gültige E-Mail eingeben'); return }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/admin`
    })
    setLoading(false)
    if (error) toast.error(error.message)
    else { setResetSent(true); toast.success('Reset-Link gesendet!') }
  }

  return (
    <div style={{ minHeight:'100vh', background:'#0a0a0f', display:'flex', alignItems:'center', justifyContent:'center', padding:24, fontFamily:'DM Sans,sans-serif' }}>
      <div style={{ width:360, background:'#111118', border:'1px solid rgba(255,255,255,0.08)', borderRadius:20, padding:32 }}>
        {!showReset ? (
          <>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ fontSize:48, marginBottom:10 }}>🔐</div>
              <div style={{ fontSize:20, fontWeight:800, color:'#f0ede8' }}>Admin Login</div>
            </div>
            <form onSubmit={login}>
              <div style={{ marginBottom:14 }}><div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>E-Mail</div><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@dein-business.de" style={inp} /></div>
              <div style={{ marginBottom:8 }}><div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>Passwort</div><input type="password" value={pass} onChange={e=>setPass(e.target.value)} placeholder="••••••••" style={inp} /></div>
              <div style={{ textAlign:'right', marginBottom:20 }}>
                <button type="button" onClick={() => { setShowReset(true); setResetEmail(email) }} style={{ background:'none', border:'none', color:'#9b9690', fontSize:12, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Passwort vergessen?</button>
              </div>
              <button type="submit" disabled={loading} style={{ width:'100%', background:'#f59e0b', color:'#fff', border:'none', borderRadius:12, padding:'14px', fontSize:15, fontWeight:700, cursor:'pointer', opacity:loading?0.7:1, fontFamily:'DM Sans,sans-serif' }}>
                {loading ? 'Anmelden…' : 'Anmelden →'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div style={{ textAlign:'center', marginBottom:28 }}>
              <div style={{ fontSize:48, marginBottom:10 }}>{resetSent ? '📧' : '🔑'}</div>
              <div style={{ fontSize:20, fontWeight:800, color:'#f0ede8' }}>{resetSent ? 'E-Mail gesendet!' : 'Passwort zurücksetzen'}</div>
            </div>
            {resetSent ? (
              <p style={{ color:'#9b9690', fontSize:14, textAlign:'center', lineHeight:1.6, marginBottom:20 }}>
                Prüfe dein Postfach und klicke auf den Link um dein Passwort zurückzusetzen.
              </p>
            ) : (
              <div style={{ marginBottom:20 }}>
                <div style={{ fontSize:12, color:'#9b9690', marginBottom:6 }}>Deine Admin E-Mail</div>
                <input type="email" value={resetEmail} onChange={e=>setResetEmail(e.target.value)} placeholder="admin@dein-business.de" style={inp} />
              </div>
            )}
            <button onClick={resetSent ? () => setShowReset(false) : resetPassword} disabled={loading}
              style={{ width:'100%', background:'#f59e0b', color:'#fff', border:'none', borderRadius:12, padding:'14px', fontSize:15, fontWeight:700, cursor:'pointer', opacity:loading?0.7:1, fontFamily:'DM Sans,sans-serif', marginBottom:10 }}>
              {resetSent ? '← Zum Login' : loading ? 'Sende…' : 'Reset-Link senden'}
            </button>
            {!resetSent && <button onClick={() => setShowReset(false)} style={{ width:'100%', background:'none', border:'none', color:'#9b9690', fontSize:13, cursor:'pointer', fontFamily:'DM Sans,sans-serif' }}>Abbrechen</button>}
          </>
        )}
      </div>
    </div>
  )
}
