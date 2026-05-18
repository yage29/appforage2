import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { realtime: { params: { eventsPerSecond: 20 } } }
)

// ─── Tenant (Kern des Multi-Tenant Systems) ────────────
const getSlug = () => {
  const p = new URLSearchParams(window.location.search)
  if (p.get('slug')) return p.get('slug')
  const parts = window.location.hostname.split('.')
  if (parts.length >= 3) return parts[0]
  return import.meta.env.VITE_TENANT_SLUG || null
}

export const getTenant = async () => {
  const slug = getSlug()
  if (!slug) throw new Error('Keine Subdomain gefunden')
  const { data, error } = await supabase.from('tenants')
    .select('*').eq('slug', slug).eq('status', 'active').single()
  if (error) throw new Error('App nicht gefunden')
  return data
}

export const updateTenant = async (id, updates) => {
  const { data, error } = await supabase.from('tenants').update(updates).eq('id', id).select().single()
  if (error) throw error; return data
}

export const uploadAsset = async (tenantId, file) => {
  if (!file) return null
  const ext = file.name.split('.').pop()
  const path = `${tenantId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('appforge').upload(path, file, { upsert: true, contentType: file.type })
  if (error) throw error
  return supabase.storage.from('appforge').getPublicUrl(path).data.publicUrl
}

// ─── Auth ──────────────────────────────────────────────
export const signIn = (email, pass) => supabase.auth.signInWithPassword({ email, password: pass })
export const signOut = () => supabase.auth.signOut()

// ─── Delivery ──────────────────────────────────────────
export const getRestaurant = async (tid) => {
  const { data } = await supabase.from('restaurants').select('*').eq('tenant_id', tid).maybeSingle()
  return data
}
export const updateRestaurant = async (tid, u) => {
  const { data, error } = await supabase.from('restaurants').upsert({ tenant_id: tid, ...u }, { onConflict: 'tenant_id' }).select().single()
  if (error) throw error; return data
}
export const getOpeningHours = async (tid) => {
  const { data } = await supabase.from('opening_hours').select('*').eq('tenant_id', tid).order('day_of_week')
  return data || []
}
export const upsertOpeningHours = async (tid, hours) => {
  for (const h of hours) {
    const { error } = await supabase.from('opening_hours')
      .upsert({ tenant_id: tid, ...h }, { onConflict: 'tenant_id,day_of_week' })
    if (error) throw error
  }
}
export const getCategories = async (tid) => {
  const { data } = await supabase.from('menu_categories').select('*').eq('tenant_id', tid).order('sort_order')
  return data || []
}
export const createCategory = async (tid, name) => {
  const { data, error } = await supabase.from('menu_categories').insert({ tenant_id: tid, name }).select().single()
  if (error) throw error; return data
}
export const updateCategory = async (id, name) => {
  const { data, error } = await supabase.from('menu_categories').update({ name }).eq('id', id).select().single()
  if (error) throw error; return data
}
export const deleteCategory = async (id) => { await supabase.from('menu_categories').delete().eq('id', id) }
export const getMenu = async (tid) => {
  const { data } = await supabase.from('menu_items').select('*,menu_categories(id,name,sort_order)').eq('tenant_id', tid).order('sort_order')
  return data || []
}
export const createMenuItem = async (item) => {
  const { data, error } = await supabase.from('menu_items').insert(item).select('*,menu_categories(id,name)').single()
  if (error) throw error; return data
}
export const updateMenuItem = async (id, u) => {
  const { data, error } = await supabase.from('menu_items').update(u).eq('id', id).select('*,menu_categories(id,name)').single()
  if (error) throw error; return data
}
export const deleteMenuItem = async (id) => { await supabase.from('menu_items').delete().eq('id', id) }
export const getOrders = async (tid, limit = 100) => {
  const { data } = await supabase.from('orders').select('*,drivers(name,phone,current_lat,current_lng)').eq('tenant_id', tid).order('created_at', { ascending: false }).limit(limit)
  return data || []
}
export const createOrder = async (order) => {
  const { data, error } = await supabase.from('orders').insert(order).select().single()
  if (error) throw error; return data
}
export const updateOrderStatus = async (id, status) => {
  const now = new Date().toISOString()
  const ts = { confirmed: { confirmed_at: now }, preparing: { preparing_at: now }, ready: { ready_at: now }, picked_up: { picked_up_at: now }, delivered: { delivered_at: now } }
  const { data, error } = await supabase.from('orders').update({ status, ...(ts[status] || {}) }).eq('id', id).select().single()
  if (error) throw error; return data
}
export const assignDriver = async (orderId, driverId) => {
  const { data, error } = await supabase.from('orders').update({ driver_id: driverId }).eq('id', orderId).select().single()
  if (error) throw error; return data
}
export const getDrivers = async (tid) => {
  const { data } = await supabase.from('drivers').select('*').eq('tenant_id', tid).order('name')
  return data || []
}
export const createDriver = async (d) => {
  const { data, error } = await supabase.from('drivers').insert(d).select().single()
  if (error) { if (error.message?.includes('unique')) throw new Error('Benutzername bereits vergeben'); throw error }
  return data
}
export const updateDriver = async (id, u) => {
  const { data, error } = await supabase.from('drivers').update(u).eq('id', id).select().single()
  if (error) throw error; return data
}
export const deleteDriver = async (id) => { await supabase.from('drivers').delete().eq('id', id) }
export const driverLogin = async (tid, username, password) => {
  const { data, error } = await supabase.rpc('driver_login', { p_tenant_id: tid, p_username: username.trim().toLowerCase(), p_password: password })
  if (error) throw error
  if (!data?.length) throw new Error('Benutzername oder Passwort falsch')
  const s = data[0]
  localStorage.setItem('drv_token', s.token); localStorage.setItem('drv_id', s.driver_id); localStorage.setItem('drv_name', s.driver_name); localStorage.setItem('drv_tid', tid)
  return s
}
export const getDriverSession = () => {
  const t = localStorage.getItem('drv_token'), id = localStorage.getItem('drv_id'), n = localStorage.getItem('drv_name'), tid = localStorage.getItem('drv_tid')
  if (!t || !id) return null; return { token: t, driver_id: id, driver_name: n, tenant_id: tid }
}
export const driverLogout = () => ['drv_token','drv_id','drv_name','drv_tid'].forEach(k => localStorage.removeItem(k))
export const updateDriverLocation = async (id, lat, lng) => { await supabase.from('drivers').update({ current_lat: lat, current_lng: lng }).eq('id', id) }
export const toggleDriverOnline = async (id, online) => { await supabase.from('drivers').update({ is_online: online }).eq('id', id) }
export const getDriverOrders = async (did) => {
  const { data } = await supabase.from('orders').select('*').eq('driver_id', did).in('status', ['ready','picked_up','delivering']).order('created_at', { ascending: false })
  return data || []
}
export const getPromoCodes = async (tid) => {
  const { data } = await supabase.from('promo_codes').select('*').eq('tenant_id', tid).order('created_at', { ascending: false })
  return data || []
}
export const createPromoCode = async (p) => {
  const { data, error } = await supabase.from('promo_codes').insert(p).select().single()
  if (error) throw error; return data
}
export const updatePromoCode = async (id, u) => { await supabase.from('promo_codes').update(u).eq('id', id) }
export const validatePromoCode = async (tid, code, total) => {
  const { data } = await supabase.from('promo_codes').select('*').eq('tenant_id', tid).eq('code', code.toUpperCase().trim()).eq('is_active', true).maybeSingle()
  if (!data) return { valid: false, message: 'Ungültiger Code' }
  if (data.max_uses && data.used_count >= data.max_uses) return { valid: false, message: 'Code ausgeschöpft' }
  if (data.valid_until && new Date(data.valid_until) < new Date()) return { valid: false, message: 'Code abgelaufen' }
  if (Number(data.min_order) > total) return { valid: false, message: `Mindestbestellwert € ${Number(data.min_order).toFixed(2)}` }
  let discount = 0
  if (data.type === 'percent') discount = total * (data.value / 100)
  if (data.type === 'fixed') discount = Math.min(data.value, total)
  if (data.type === 'free_delivery') discount = 2.50
  return { valid: true, discount: Math.round(discount * 100) / 100, promo: data }
}
export const usePromoCode = async (id) => {
  const { data } = await supabase.from('promo_codes').select('used_count').eq('id', id).single()
  if (data) await supabase.from('promo_codes').update({ used_count: (data.used_count || 0) + 1 }).eq('id', id)
}
export const getReviews = async (tid) => {
  const { data } = await supabase.from('reviews').select('*').eq('tenant_id', tid).order('created_at', { ascending: false })
  return data || []
}
export const createReview = async (r) => {
  const { data, error } = await supabase.from('reviews').insert(r).select().single()
  if (error) throw error; return data
}
export const replyToReview = async (id, reply) => { await supabase.from('reviews').update({ owner_reply: reply }).eq('id', id) }
export const validateZipRadius = async (tid, zip) => {
  const { data: t } = await supabase.from('tenants').select('zip,city').eq('id', tid).single()
  const { data: r } = await supabase.from('restaurants').select('delivery_radius_km').eq('tenant_id', tid).single()
  if (!r?.delivery_radius_km || !t?.zip) return { valid: true }
  if (Math.abs(parseInt(zip || '0') - parseInt(t.zip || '0')) > r.delivery_radius_km * 60)
    return { valid: false, message: `Wir liefern nur ${r.delivery_radius_km} km um ${t.city}` }
  return { valid: true }
}
export const getAnalytics = async (tid, days = 30) => {
  const since = new Date(); since.setDate(since.getDate() - days)
  const { data } = await supabase.from('orders').select('total,created_at,status,items').eq('tenant_id', tid).gte('created_at', since.toISOString())
  return data || []
}

// ─── Events ────────────────────────────────────────────
export const getEvents = async (tid, upcoming = true) => {
  let q = supabase.from('events').select('*,ticket_types(id,name,price,sold,quantity)').eq('tenant_id', tid).eq('is_published', true).order('starts_at')
  if (upcoming) q = q.gte('starts_at', new Date().toISOString())
  const { data } = await q; return data || []
}
export const getEvent = async (id) => {
  const { data, error } = await supabase.from('events').select('*,ticket_types(*)').eq('id', id).single()
  if (error) throw error; return data
}
export const getOrganizerEvents = async (tid) => {
  const { data } = await supabase.from('events').select('*,ticket_types(*)').eq('tenant_id', tid).order('starts_at', { ascending: false })
  return data || []
}
export const createEvent = async (ev) => {
  const { data, error } = await supabase.from('events').insert(ev).select().single()
  if (error) throw error; return data
}
export const updateEvent = async (id, u) => {
  const { data, error } = await supabase.from('events').update(u).eq('id', id).select().single()
  if (error) throw error; return data
}
export const createTicketType = async (tt) => {
  const { data, error } = await supabase.from('ticket_types').insert(tt).select().single()
  if (error) throw error; return data
}
export const buyTicket = async (ticket) => {
  const num = 'TK-' + Math.random().toString(36).substring(2, 10).toUpperCase()
  const qr = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now()
  const { data, error } = await supabase.from('tickets').insert({ ...ticket, ticket_number: num, qr_code: qr, status: 'paid' }).select().single()
  if (error) throw error
  const { data: tt } = await supabase.from('ticket_types').select('sold').eq('id', ticket.ticket_type_id).single()
  if (tt) await supabase.from('ticket_types').update({ sold: (tt.sold || 0) + ticket.quantity }).eq('id', ticket.ticket_type_id)
  return data
}
export const getUserTickets = async (email, tid) => {
  let q = supabase.from('tickets').select('*,events(id,title,starts_at,venue_name,venue_city,cover_url),ticket_types(name,perks)').eq('buyer_email', email).order('created_at', { ascending: false })
  if (tid) q = q.eq('tenant_id', tid)
  const { data } = await q; return data || []
}
export const scanTicket = async (qrCode, eventId) => {
  const { data: t } = await supabase.from('tickets').select('*,events(id,title),ticket_types(name)').eq('qr_code', qrCode).maybeSingle()
  if (!t) return { result: 'invalid', message: 'Ticket nicht gefunden' }
  if (t.events?.id !== eventId) return { result: 'wrong_event', message: 'Falsches Event', ticket: t }
  if (t.status === 'used') return { result: 'already_used', message: 'Bereits eingecheckt', ticket: t, checked_in_at: t.checked_in_at }
  if (t.status !== 'paid') return { result: 'invalid', message: 'Ticket ungültig', ticket: t }
  await supabase.from('tickets').update({ status: 'used', checked_in_at: new Date().toISOString() }).eq('id', t.id)
  return { result: 'valid', message: `Willkommen, ${t.buyer_name}!`, ticket: t }
}
export const getEventStats = async (eventId) => {
  const { data } = await supabase.from('tickets').select('status,total_price,ticket_types(name)').eq('event_id', eventId)
  const paid = (data || []).filter(t => ['paid','used'].includes(t.status))
  return { total_sold: paid.length, revenue: paid.reduce((s, t) => s + Number(t.total_price), 0), checked_in: (data || []).filter(t => t.status === 'used').length }
}

// ─── Booking ───────────────────────────────────────────
export const getServices = async (tid) => {
  const { data } = await supabase.from('services').select('*').eq('tenant_id', tid).eq('is_active', true).order('name')
  return data || []
}
export const getStaff = async (tid) => {
  const { data } = await supabase.from('staff_members').select('*').eq('tenant_id', tid)
  return data || []
}
export const getSlots = async (tid, serviceId, staffId, date) => {
  const { data: booked } = await supabase.from('bookings').select('starts_at,ends_at').eq('tenant_id', tid).gte('starts_at', date + 'T00:00:00').lte('starts_at', date + 'T23:59:59').neq('status', 'cancelled').eq('staff_id', staffId)
  const { data: svc } = await supabase.from('services').select('duration_minutes').eq('id', serviceId).single()
  const dur = (svc?.duration_minutes || 60) * 60000
  const slots = []; let cur = new Date(date + 'T09:00:00')
  const end = new Date(date + 'T18:00:00')
  while (cur < end) {
    const slotEnd = new Date(cur.getTime() + dur)
    const busy = (booked || []).some(b => cur < new Date(b.ends_at) && slotEnd > new Date(b.starts_at))
    if (!busy) slots.push(cur.toISOString())
    cur = new Date(cur.getTime() + 30 * 60000)
  }
  return slots
}
export const createBooking = async (b) => {
  const { data, error } = await supabase.from('bookings').insert(b).select().single()
  if (error) throw error; return data
}
export const getBookings = async (tid, date) => {
  let q = supabase.from('bookings').select('*,services(name,duration_minutes,price),staff_members(name)').eq('tenant_id', tid).order('starts_at')
  if (date) q = q.gte('starts_at', date + 'T00:00:00').lte('starts_at', date + 'T23:59:59')
  const { data } = await q; return data || []
}

// ─── Table ─────────────────────────────────────────────
export const getTables = async (tid) => {
  const { data } = await supabase.from('restaurant_tables').select('*').eq('tenant_id', tid).eq('is_active', true)
  return data || []
}
export const getReservations = async (tid, date) => {
  let q = supabase.from('reservations').select('*,restaurant_tables(name,capacity)').eq('tenant_id', tid).neq('status', 'cancelled')
  if (date) q = q.eq('date', date)
  const { data } = await q.order('time'); return data || []
}
export const createReservation = async (r) => {
  const { data, error } = await supabase.from('reservations').insert(r).select().single()
  if (error) throw error; return data
}
export const updateReservationStatus = async (id, status) => { await supabase.from('reservations').update({ status }).eq('id', id) }

// ─── Loyalty ───────────────────────────────────────────
export const getLoyaltyCard = async (tid, email) => {
  const { data } = await supabase.from('loyalty_cards').select('*').eq('tenant_id', tid).eq('customer_email', email).maybeSingle()
  return data
}
export const createLoyaltyCard = async (tid, email, name) => {
  const { data, error } = await supabase.from('loyalty_cards').insert({ tenant_id: tid, customer_email: email, customer_name: name }).select().single()
  if (error) throw error; return data
}
export const addStamp = async (cardId, tid) => {
  const { data: c } = await supabase.from('loyalty_cards').select('stamps,total_visits').eq('id', cardId).single()
  const stamps = (c?.stamps || 0) + 1
  await supabase.from('loyalty_cards').update({ stamps, total_visits: (c?.total_visits || 0) + 1 }).eq('id', cardId)
  await supabase.from('loyalty_transactions').insert({ tenant_id: tid, card_id: cardId, type: 'stamp', stamps: 1, description: 'Stempel' })
  return stamps
}

// ─── Shop ──────────────────────────────────────────────
export const getShopCategories = async (tid) => {
  const { data } = await supabase.from('shop_categories').select('*').eq('tenant_id', tid).order('sort_order')
  return data || []
}
export const getShopProducts = async (tid, catId) => {
  let q = supabase.from('shop_products').select('*,shop_categories(id,name)').eq('tenant_id', tid).eq('is_available', true).order('sort_order')
  if (catId) q = q.eq('category_id', catId)
  const { data } = await q; return data || []
}
export const createShopOrder = async (o) => {
  const { data, error } = await supabase.from('shop_orders').insert(o).select().single()
  if (error) throw error; return data
}
export const getShopOrders = async (tid) => {
  const { data } = await supabase.from('shop_orders').select('*').eq('tenant_id', tid).order('created_at', { ascending: false })
  return data || []
}

// ─── Fitness ───────────────────────────────────────────
export const getFitnessClasses = async (tid, upcoming = true) => {
  let q = supabase.from('fitness_classes').select('*').eq('tenant_id', tid).eq('is_cancelled', false).order('starts_at')
  if (upcoming) q = q.gte('starts_at', new Date().toISOString())
  const { data } = await q; return data || []
}
export const bookClass = async (b) => {
  const { data, error } = await supabase.from('class_bookings').insert(b).select().single()
  if (error) throw error; return data
}
export const getMemberships = async (tid) => {
  const { data } = await supabase.from('memberships').select('*').eq('tenant_id', tid).eq('status', 'active')
  return data || []
}

// ─── Realtime ──────────────────────────────────────────
export const subscribeOrders = (tid, onNew, onUpdate) =>
  supabase.channel('orders-' + tid)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders', filter: 'tenant_id=eq.' + tid }, p => onNew?.(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: 'tenant_id=eq.' + tid }, p => onUpdate?.(p.new))
    .subscribe()

export const subscribeOrder = (id, cb) =>
  supabase.channel('order-' + id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: 'id=eq.' + id }, p => cb?.(p.new))
    .subscribe()

export const subscribeDriver = (id, cb) =>
  supabase.channel('driver-' + id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'drivers', filter: 'id=eq.' + id }, p => cb?.(p.new))
    .subscribe()


// ─── Booking Extra Functions ──────────────────────────────
export const createService = async (data) => {
  const { data: result, error } = await supabase.from('services').insert(data).select().single()
  if (error) throw error; return result
}
export const createStaffMember = async (data) => {
  const { data: result, error } = await supabase.from('staff_members').insert(data).select().single()
  if (error) throw error; return result
}
export const updateBookingStatus = async (id, status) => {
  const { error } = await supabase.from('bookings').update({ status }).eq('id', id)
  if (error) throw error


// Alias für Rückwärtskompatibilität
export const getStaffMembers = async (tenantId) => {
  const { data, error } = await supabase
    .from('staff_members')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return data || []
}

// Freie Slots berechnen basierend auf bestehenden Buchungen
export const getAvailableSlots = async (tenantId, serviceId, staffId, date) => {
  // Service-Dauer holen
  const { data: service } = await supabase
    .from('services')
    .select('duration_minutes')
    .eq('id', serviceId)
    .single()
  
  const duration = service?.duration_minutes || 60

  // Öffnungszeiten des Tenants
  const { data: tenant } = await supabase
    .from('tenants')
    .select('settings')
    .eq('id', tenantId)
    .single()
  
  const settings = tenant?.settings || {}
  const openTime = settings.open_time || '09:00'
  const closeTime = settings.close_time || '18:00'

  // Bestehende Buchungen an diesem Tag
  const { data: bookings } = await supabase
    .from('bookings')
    .select('starts_at, ends_at')
    .eq('tenant_id', tenantId)
    .eq('staff_id', staffId)
    .neq('status', 'cancelled')
    .gte('starts_at', `${date}T00:00:00`)
    .lt('starts_at', `${date}T23:59:59`)

  // Alle möglichen Slots generieren (30-Minuten-Raster)
  const slots = []
  const [openH, openM] = openTime.split(':').map(Number)
  const [closeH, closeM] = closeTime.split(':').map(Number)
  
  const startMinutes = openH * 60 + openM
  const endMinutes = closeH * 60 + closeM

  for (let m = startMinutes; m + duration <= endMinutes; m += 30) {
    const slotStart = new Date(`${date}T${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}:00`)
    const slotEnd = new Date(slotStart.getTime() + duration * 60000)
    
    // Vergangen?
    if (slotStart <= new Date()) continue

    // Kollision mit bestehender Buchung?
    const collision = (bookings || []).some(b => {
      const bStart = new Date(b.starts_at)
      const bEnd = new Date(b.ends_at)
      return slotStart < bEnd && slotEnd > bStart
    })

    if (!collision) slots.push(slotStart.toISOString())
  }

  return slots
}
