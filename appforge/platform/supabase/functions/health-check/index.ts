import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const start = Date.now()
  const checks: Record<string, any> = {}

  // DB Check
  try {
    const { count } = await supabase.from('tenants').select('*', { count: 'exact', head: true })
    checks.database = { status: 'ok', tenants: count, latency_ms: Date.now() - start }
  } catch (e: any) {
    checks.database = { status: 'error', error: e.message }
  }

  // Stripe Check
  try {
    const res = await fetch('https://api.stripe.com/v1/balance', {
      headers: { 'Authorization': `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}` }
    })
    checks.stripe = { status: res.ok ? 'ok' : 'error', http_status: res.status }
  } catch (e: any) {
    checks.stripe = { status: 'error', error: e.message }
  }

  // Resend Check
  try {
    const res = await fetch('https://api.resend.com/domains', {
      headers: { 'Authorization': `Bearer ${Deno.env.get('RESEND_API_KEY')}` }
    })
    checks.resend = { status: res.ok ? 'ok' : 'error', http_status: res.status }
  } catch (e: any) {
    checks.resend = { status: 'error', error: e.message }
  }

  // Notification Queue Check
  try {
    const { count: pending } = await supabase.from('notification_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending')
    const { count: failed } = await supabase.from('notification_queue').select('*', { count: 'exact', head: true }).eq('status', 'failed')
    checks.notification_queue = { status: failed! > 10 ? 'warning' : 'ok', pending, failed }
  } catch (e: any) {
    checks.notification_queue = { status: 'error', error: e.message }
  }

  // Health Log schreiben
  const overall = Object.values(checks).some((c: any) => c.status === 'error') ? 'error'
    : Object.values(checks).some((c: any) => c.status === 'warning') ? 'warning' : 'ok'

  await supabase.from('system_health_log').insert({
    component: 'health_check', status: overall,
    message: `Health Check: ${overall}`,
    details: { checks, total_latency_ms: Date.now() - start }
  }).catch(() => {})

  return new Response(JSON.stringify({ status: overall, checks, timestamp: new Date().toISOString() }), {
    status: overall === 'error' ? 503 : 200,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
})
