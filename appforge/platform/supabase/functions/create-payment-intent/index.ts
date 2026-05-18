import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const { tenant_id, amount, currency = 'eur', description } = await req.json()

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Tenant Stripe Key holen (falls Tenant eigenen Stripe hat)
    const { data: restaurant } = await supabase
      .from('restaurants')
      .select('stripe_secret_key, stripe_publishable_key')
      .eq('tenant_id', tenant_id)
      .single()

    // Entweder Tenant-Key oder Platform-Key
    const stripeKey = restaurant?.stripe_secret_key || Deno.env.get('STRIPE_SECRET_KEY')!

    const body = new URLSearchParams({
      amount: String(Math.round(amount * 100)),
      currency,
      'automatic_payment_methods[enabled]': 'true',
      description: description || 'Bestellung',
    })

    const res = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    const pi = await res.json()
    if (pi.error) throw new Error(pi.error.message)

    return new Response(
      JSON.stringify({ clientSecret: pi.client_secret, publishableKey: restaurant?.stripe_publishable_key }),
      { headers: { ...cors, 'Content-Type': 'application/json' } }
    )
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } }
    )
  }
})
