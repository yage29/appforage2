import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }

// Diese Function ist ein Alias für send-notification mit Template 'welcome'
// Wird für Rückwärtskompatibilität behalten
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const body = await req.json()
    const { email, name, slug, product_type, temp_password } = body

    const appUrl = `https://${slug}.appforge.de`
    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
      },
      body: JSON.stringify({
        template_name: 'welcome',
        recipient_email: email,
        variables: { name, app_url: appUrl, admin_url: `${appUrl}/admin`, email, temp_password: temp_password || '(wurde per E-Mail gesendet)' },
      })
    })
    const result = await res.json()
    return new Response(JSON.stringify(result), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (e: any) {
    return new Response(JSON.stringify({ success: false, error: e.message }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})
