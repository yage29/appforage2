// Gemeinsame UI-Komponenten für alle Admin-Tabs
export const AC = '#f0a500'

export function Card({ title, children, action }) {
  return (
    <div style={{ background:'#111110', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, overflow:'hidden', marginBottom:16 }}>
      {title && <div style={{ padding:'14px 18px', borderBottom:'1px solid rgba(255,255,255,0.06)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div style={{ fontSize:14, fontWeight:500, color:'#9b9690' }}>{title}</div>
        {action}
      </div>}
      <div style={{ padding:18 }}>{children}</div>
    </div>
  )
}

export function Btn({ children, onClick, loading, danger, ghost, small, disabled }) {
  const bg = danger ? 'rgba(240,64,64,0.12)' : ghost ? 'rgba(255,255,255,0.06)' : AC
  const color = danger ? '#f04040' : ghost ? '#9b9690' : '#000'
  const border = danger ? '1px solid rgba(240,64,64,0.25)' : ghost ? '1px solid rgba(255,255,255,0.1)' : 'none'
  return (
    <button onClick={onClick} disabled={loading||disabled} style={{ background:bg,color,border,borderRadius:small?7:10,padding:small?'6px 12px':'9px 18px',fontSize:small?11:13,fontWeight:600,cursor:'pointer',opacity:(loading||disabled)?0.6:1,whiteSpace:'nowrap',fontFamily:'DM Sans,sans-serif' }}>
      {loading?'…':children}
    </button>
  )
}

export function Inp({ value, onChange, placeholder, type='text', style={} }) {
  return (
    <input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} type={type}
      style={{ width:'100%',background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:9,padding:'9px 12px',fontSize:13,color:'#f0ede8',fontFamily:'DM Sans,sans-serif',outline:'none',...style }}
      onFocus={e=>e.target.style.borderColor=AC} onBlur={e=>e.target.style.borderColor='rgba(255,255,255,0.1)'}/>
  )
}

export function Badge({ children, color='rgba(240,165,0,0.15)', textColor='#f0a500' }) {
  return <span style={{ background:color,color:textColor,fontSize:10,fontWeight:700,padding:'3px 8px',borderRadius:6,textTransform:'uppercase',letterSpacing:'0.05em' }}>{children}</span>
}

export const STATUS_COLORS = {
  pending:    { bg:'rgba(240,165,0,0.12)',  color:'#f0a500',  label:'Ausstehend' },
  confirmed:  { bg:'rgba(77,166,255,0.12)', color:'#4da6ff',  label:'Bestätigt' },
  preparing:  { bg:'rgba(124,58,237,0.12)', color:'#a78bfa',  label:'Zubereitung' },
  ready:      { bg:'rgba(62,207,142,0.12)', color:'#3ecf8e',  label:'Bereit' },
  picked_up:  { bg:'rgba(62,207,142,0.15)', color:'#3ecf8e',  label:'Abgeholt' },
  delivering: { bg:'rgba(62,207,142,0.15)', color:'#3ecf8e',  label:'Unterwegs' },
  delivered:  { bg:'rgba(62,207,142,0.12)', color:'#3ecf8e',  label:'Geliefert' },
  cancelled:  { bg:'rgba(240,64,64,0.12)',  color:'#f04040',  label:'Storniert' },
}
