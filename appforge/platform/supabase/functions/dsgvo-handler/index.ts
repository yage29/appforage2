import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  try {
    const { action, tenant_id, email } = await req.json()
    if (!action || !tenant_id || !email) throw new Error('action, tenant_id, email erforderlich')

    if (action === 'export') {
      const { data } = await supabase.rpc('export_customer_data', { p_tenant_id: tenant_id, p_email: email })
      await supabase.from('data_export_requests').insert({ tenant_id, customer_email: email, status: 'ready', completed_at: new Date().toISOString() })
      return new Response(JSON.stringify({ success: true, data }), { headers: { ...cors, 'Content-Type': 'application/json' } })
    }

    if (action === 'delete') {
      const { data } = await supabase.rpc('delete_customer_data', { p_tenant_id: tenant_id, p_email: email })
      await supabase.from('data_deletion_requests').insert({ tenant_id, customer_email: email, status: 'completed', completed_at: new Date().toISOString() })
      return new Response(JSON.stringify({ success: true, message: data }), { headers: { ...cors, 'Content-Type': 'application/json' } })
    }

    throw new Error('Unbekannte Action. Erlaubt: export, delete')
  } catch (e: any) {
    return new Response(JSON.stringify({ success: false, error: e.message }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})
