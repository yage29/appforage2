import { useState, useEffect } from 'react'
import { getReviews, replyToReview } from '../../lib/supabase'
import { Card, Btn, AC } from './_ui'
import toast from 'react-hot-toast'

export default function ReviewsTab({ tenantId }) {
  const [reviews, setReviews] = useState([])
  const [replyId, setReplyId] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => { if(tenantId) getReviews(tenantId).then(setReviews) }, [tenantId])

  const avg = reviews.length ? (reviews.reduce((s,r)=>s+(r.rating||0),0)/reviews.length).toFixed(1) : '–'

  const doReply = async (id) => {
    if (!replyText.trim()) { toast.error('Antwort eingeben'); return }
    setSaving(true)
    try { await replyToReview(id, replyText.trim()); setReviews(p=>p.map(r=>r.id===id?{...r,owner_reply:replyText.trim()}:r)); setReplyId(null); setReplyText(''); toast.success('Antwort gespeichert') }
    catch(e) { toast.error(e.message) }
    setSaving(false)
  }

  return (
    <div>
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16 }}>
        <h1 style={{ fontSize:22,fontWeight:800,color:'#f0ede8',letterSpacing:'-0.02em' }}>Bewertungen</h1>
        <div style={{ textAlign:'center' }}><div style={{ fontSize:28,fontWeight:900,color:AC }}>{avg}</div><div style={{ fontSize:11,color:'#5c5955' }}>⭐ von {reviews.length}</div></div>
      </div>
      <Card>
        {reviews.length === 0 ? (
          <div style={{ textAlign:'center',padding:40,color:'#5c5955',fontSize:13 }}>Noch keine Bewertungen</div>
        ) : reviews.map(r => (
          <div key={r.id} style={{ padding:'14px 0',borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
            <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:6 }}>
              <div>
                <div style={{ fontSize:13,fontWeight:500,color:'#f0ede8',marginBottom:2 }}>{r.customer_name||'Anonym'}</div>
                <div style={{ fontSize:11,color:'#5c5955' }}>{new Date(r.created_at).toLocaleDateString('de',{day:'2-digit',month:'short',year:'numeric'})}</div>
              </div>
              <div style={{ fontSize:18 }}>{'⭐'.repeat(r.rating||0)}</div>
            </div>
            {r.comment&&<div style={{ fontSize:13,color:'#9b9690',lineHeight:1.5,marginBottom:8 }}>{r.comment}</div>}
            {r.owner_reply ? (
              <div style={{ background:'rgba(240,165,0,0.07)',border:'1px solid rgba(240,165,0,0.15)',borderRadius:8,padding:'9px 12px',fontSize:12,color:'#9b9690' }}>
                <span style={{ color:AC,fontWeight:600 }}>Deine Antwort: </span>{r.owner_reply}
              </div>
            ) : (
              replyId === r.id ? (
                <div style={{ display:'flex',gap:8,alignItems:'flex-start' }}>
                  <textarea value={replyText} onChange={e=>setReplyText(e.target.value)} placeholder="Deine Antwort…" style={{ flex:1,background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,padding:'8px 11px',fontSize:12,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',resize:'none',minHeight:60 }} />
                  <div style={{ display:'flex',flexDirection:'column',gap:6 }}>
                    <Btn onClick={()=>doReply(r.id)} loading={saving} small>Senden</Btn>
                    <Btn onClick={()=>setReplyId(null)} ghost small>Abbrechen</Btn>
                  </div>
                </div>
              ) : (
                <Btn onClick={()=>{setReplyId(r.id);setReplyText('')}} ghost small>Antworten</Btn>
              )
            )}
          </div>
        ))}
      </Card>
    </div>
  )
}
