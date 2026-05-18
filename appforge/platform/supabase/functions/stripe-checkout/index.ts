import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const STRIPE_SECRET = Deno.env.get('STRIPE_SECRET_KEY')!
const BASE_URL = Deno.env.get('APP_BASE_URL') || 'https://appforge.de'

const PRICES: Record<string, { setup: number; name: string }> = {
  delivery: { setup: 29900, name: 'Liefer-App' },
  events:   { setup: 49900, name: 'Event-App' },
  booking:  { setup: 39900, name: 'Buchungs-App' },
  table:    { setup: 19900, name: 'Tischreservierung' },
  menu:     { setup: 14900, name: 'Digitale Speisekarte' },
  loyalty:  { setup: 24900, name: 'Treue-App' },
  shop:     { setup: 59900, name: 'Online-Shop' },
  fitness:  { setup: 44900, name: 'Fitness-App' },
  crm:      { setup: 59900, name: 'CRM & Kunden' },
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const body = await req.json()
    const {
      product_type, business_name, email, slug, primary_color,
      amount_cents, description: desc, success_url: clientSuccessUrl,
      cancel_url: clientCancelUrl, ticket_id,
    } = body

    // ── MODUS 1: In-App Payment (Bestellung, Ticket, Buchung) ────
    if (amount_cents) {
      if (!amount_cents || !email) throw new Error('amount_cents und email erforderlich')

      const sessionBody = new URLSearchParams({
        'payment_method_types[]': 'card',
        'mode': 'payment',
        'customer_email': email,
        'success_url': clientSuccessUrl || `${BASE_URL}?payment=success`,
        'cancel_url':  clientCancelUrl  || `${BASE_URL}?payment=cancelled`,
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][product_data][name]': desc || 'Zahlung',
        'line_items[0][price_data][unit_amount]': String(amount_cents),
        'line_items[0][quantity]': '1',
        'metadata[type]': 'in_app_payment',
        'metadata[tenant_slug]': slug || '',
        'metadata[ticket_id]': ticket_id || '',
      })

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${STRIPE_SECRET}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: sessionBody.toString(),
      })
      const session = await stripeRes.json()
      if (session.error) throw new Error(session.error.message)

      return new Response(
        JSON.stringify({ url: session.url, session_id: session.id }),
        { headers: { ...cors, 'Content-Type': 'application/json' } }
      )
    }

    // ── MODUS 2: Plattform-Kauf (AppForge Abo) ────────────────────
    if (!product_type || !email || !slug || !business_name) {
      throw new Error('product_type, email, slug, business_name erforderlich')
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { data: existing } = await supabase
      .from('tenants').select('id').eq('slug', slug).maybeSingle()
    if (existing) throw new Error(`Subdomain "${slug}" ist bereits vergeben`)

    const price = PRICES[product_type]
    if (!price) throw new Error(`Unbekanntes Produkt: ${product_type}`)

    const sessionBody = new URLSearchParams({
      'payment_method_types[]': 'card',
      'mode': 'payment',
      'customer_email': email,
      'success_url': `${BASE_URL}/onboarding?success=true&session_id={CHECKOUT_SESSION_ID}`,
      'cancel_url':  `${BASE_URL}/onboarding?cancelled=true`,
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][product_data][name]': price.name,
      'line_items[0][price_data][product_data][description]': `AppForge ${price.name} — Einmalzahlung`,
      'line_items[0][price_data][unit_amount]': String(price.setup),
      'line_items[0][quantity]': '1',
      'metadata[product_type]': product_type,
      'metadata[business_name]': business_name,
      'metadata[email]': email,
      'metadata[slug]': slug,
      'metadata[primary_color]': primary_color || '#e8420a',
    })

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${STRIPE_SECRET}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: sessionBody.toString(),
    })

    const session = await stripeRes.json()
    if (session.error) throw new Error(session.error.message)

    return new Response(
      JSON.stringify({ url: session.url, session_id: session.id }),
      { headers: { ...cors, 'Content-Type': 'application/json' } }
    )

  } catch (e: any) {
    console.error('stripe-checkout Fehler:', e.message)
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } }
    )
  }
})
