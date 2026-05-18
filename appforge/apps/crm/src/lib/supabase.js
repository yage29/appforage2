import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(

export const signIn = (email, pass) => supabase.auth.signInWithPassword({ email, password: pass })
export const signOut = () => supabase.auth.signOut()

// CRM Kunden
export const getCustomers = async (tenantId, filters = {}) => {
  let q = supabase.from('crm_customers').select('*').eq('tenant_id', tenantId).order('last_visit', { ascending: false })
  if (filters.search) q = q.or(`name.ilike.%${filters.search}%,email.ilike.%${filters.search}%,phone.ilike.%${filters.search}%`)
  if (filters.tag) q = q.contains('tags', [filters.tag])
  const { data, error } = await q
  if (error) throw error; return data || []
}

export const createCustomer = async (data) => {
  const { data: result, error } = await supabase.from('crm_customers').insert(data).select().single()
  if (error) throw error; return result
}

export const updateCustomer = async (id, updates) => {
  const { data, error } = await supabase.from('crm_customers').update(updates).eq('id', id).select().single()
  if (error) throw error; return data
}

export const deleteCustomer = async (id) => {
  const { error } = await supabase.from('crm_customers').delete().eq('id', id)
  if (error) throw error
}

// CRM Aktivitäten
export const getActivities = async (tenantId, customerId = null) => {
  let q = supabase.from('crm_activities').select('*, crm_customers(name,email)').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(100)
  if (customerId) q = q.eq('customer_id', customerId)
  const { data } = await q; return data || []
}

export const createActivity = async (data) => {
  const { data: result, error } = await supabase.from('crm_activities').insert(data).select().single()
  if (error) throw error
  // Letzten Kontakt beim Kunden aktualisieren
  await supabase.from('crm_customers').update({ last_visit: new Date().toISOString(), total_visits: supabase.rpc('increment', { x: 1 }) }).eq('id', data.customer_id).catch(() => {})
  return result
}

// CRM Kampagnen
export const getCampaigns = async (tenantId) => {
  const { data } = await supabase.from('crm_campaigns').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false })
  return data || []
}

export const createCampaign = async (data) => {
  const { data: result, error } = await supabase.from('crm_campaigns').insert(data).select().single()
  if (error) throw error; return result
}

// CRM Stats
export const getCRMStats = async (tenantId) => {
  const [{ count: total }, { count: thisMonth }, { data: recent }] = await Promise.all([
    supabase.from('crm_customers').select('*', { count: 'exact', head: true }).eq('tenant_id', tenantId),
    supabase.from('crm_customers').select('*', { count: 'exact', head: true }).eq('tenant_id', tenantId).gte('created_at', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()),
    supabase.from('crm_customers').select('id,last_visit').eq('tenant_id', tenantId).lt('last_visit', new Date(Date.now() - 30*24*60*60*1000).toISOString()),
  ])
  return { total: total || 0, thisMonth: thisMonth || 0, inactive: (recent||[]).length }
}

export const updateTenant = async (id, updates) => {
  const { data, error } = await supabase.from('tenants').update(updates).eq('id', id).select().single()
  if (error) throw error; return data
}

export const uploadAsset = async (tenantId, file) => {
  const ext = file.name.split('.').pop()
  const path = `${tenantId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('appforge').upload(path, file, { upsert: true, contentType: file.type })
  if (error) throw error
  return supabase.storage.from('appforge').getPublicUrl(path).data.publicUrl
}
