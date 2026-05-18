import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-master-token',
}

// Master Token - nur du kennst ihn (in Supabase Secrets gespeichert)
const MASTER_TOKEN = Deno.env.get('MASTER_ADMIN_TOKEN')!

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  // Auth prüfen
  const token = req.headers.get('x-master-token')
  if (!token || token !== MASTER_TOKEN) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...cors, 'Content-Type': 'application/json' }
    })
  }

  // Service Role nur auf dem Server - nie im Browser
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const url = new URL(req.url)
  const action = url.searchParams.get('action')
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}

  try {
    let data

    switch (action) {
      case 'get_tenants':
        const { data: tenants } = await supabase.from('tenants')
          .select('*').order('created_at', { ascending: false })
        data = tenants
        break

      case 'update_tenant_status': {
        const { id, status } = body
        const { data: updated } = await supabase.from('tenants')
          .update({ status }).eq('id', id).select().single()
        data = updated
        break
      }

      case 'delete_tenant': {
        const { id } = body
        await supabase.from('tenants').delete().eq('id', id)
        data = { success: true }
        break
      }

      case 'create_tenant': {
        const { data: tenantId, error } = await supabase.rpc('create_tenant_with_defaults', {
          p_product_type: body.product_type,
          p_name: body.name,
          p_slug: body.slug,
          p_email: body.email,
          p_primary_color: body.primary_color || '#e8420a',
        })
        if (error) throw error
        if (body.product_type === 'delivery') {
          await supabase.rpc('insert_demo_data', { p_tenant_id: tenantId })
        }
        data = { tenant_id: tenantId }
        break
      }

      case 'get_stats': {
        const { data: ts } = await supabase.from('tenants').select('product_type,status,created_at')
        const MRR_MAP: Record<string, number> = { delivery:29, events:49, booking:39, table:19, menu:14, loyalty:24, shop:49, fitness:44, crm:59 }
        const active = (ts||[]).filter((t: any) => t.status === 'active')
        data = {
          total: (ts||[]).length,
          active: active.length,
          mrr: active.reduce((s: number, t: any) => s + (MRR_MAP[t.product_type] || 0), 0),
          today: (ts||[]).filter((t: any) => new Date(t.created_at).toDateString() === new Date().toDateString()).length,
        }
        break
      }

      default:
        throw new Error(`Unbekannte Action: ${action}`)
    }

    return new Response(JSON.stringify({ data }), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    })

  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' }
    })
  }
})
