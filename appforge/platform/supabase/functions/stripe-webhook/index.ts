import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const STRIPE_SECRET = Deno.env.get('STRIPE_SECRET_KEY')!
const WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET')!

// Echte Stripe Webhook Signaturvalidierung
async function verifyStripeSignature(payload: string, sigHeader: string, secret: string): Promise<boolean> {
  const parts = sigHeader.split(',')
  const timestamp = parts.find(p => p.startsWith('t='))?.split('=')[1]
  const sig = parts.find(p => p.startsWith('v1='))?.split('=')[1]
  if (!timestamp || !sig) return false

  // Toleranz: 5 Minuten
  const tolerance = 300
  if (Math.abs(Date.now() / 1000 - parseInt(timestamp)) > tolerance) {
    console.error('Webhook timestamp außerhalb Toleranz')
    return false
  }

  const signedPayload = `${timestamp}.${payload}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signedPayload))
  const expectedSig = Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('')

  return expectedSig === sig
}

// E-Mail über Resend senden
async function sendWelcomeEmail(email: string, name: string, slug: string, productType: string, tempPassword: string) {
  const RESEND_KEY = Deno.env.get('RESEND_API_KEY')
  if (!RESEND_KEY) {
    console.log('Kein RESEND_API_KEY — E-Mail wird übersprungen')
    return
  }

  const appUrl = `https://${slug}.appforge.de`
  const adminUrl = `${appUrl}/admin`

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:40px 20px;background:#f5f5f5">
      <div style="background:#fff;border-radius:16px;padding:40px;box-shadow:0 2px 20px rgba(0,0,0,0.07)">
        <div style="text-align:center;margin-bottom:32px">
          <div style="font-size:48px;margin-bottom:12px">🎉</div>
          <h1 style="font-size:24px;font-weight:900;color:#06060a;margin:0">Deine App ist live!</h1>
        </div>
        <p style="color:#6b6560;line-height:1.7;margin-bottom:24px">
          Hallo ${name},<br><br>
          deine AppForge App ist sofort verfügbar. Hier sind deine Zugangsdaten:
        </p>
        <div style="background:#f8f5f2;border-radius:12px;padding:20px;margin-bottom:24px">
          <div style="margin-bottom:12px"><strong style="color:#06060a">🌐 Kunden-App:</strong><br><a href="${appUrl}" style="color:#7c3aed">${appUrl}</a></div>
          <div style="margin-bottom:12px"><strong style="color:#06060a">⚙️ Admin-Dashboard:</strong><br><a href="${adminUrl}" style="color:#7c3aed">${adminUrl}</a></div>
          <div style="margin-bottom:12px"><strong style="color:#06060a">📧 Admin E-Mail:</strong><br>${email}</div>
          <div><strong style="color:#06060a">🔑 Temporäres Passwort:</strong><br><code style="background:#e8e4e0;padding:4px 8px;border-radius:6px;font-size:14px">${tempPassword}</code></div>
        </div>
        <a href="${adminUrl}" style="display:block;background:#7c3aed;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px;margin-bottom:24px">
          Zum Admin-Dashboard →
        </a>
        <p style="color:#b0aaa3;font-size:12px;text-align:center">
          Bitte ändere dein Passwort beim ersten Login.<br>
          Bei Fragen: support@appforge.de
        </p>
      </div>
    </body>
    </html>
  `

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'AppForge <noreply@appforge.de>',
      to: [email],
      subject: `✅ Deine ${productType} App ist live — ${name}`,
      html,
    })
  })

  if (!res.ok) console.error('Resend Fehler:', await res.text())
  else console.log(`✅ Welcome E-Mail gesendet an ${email}`)
}

serve(async (req) => {
  const signature = req.headers.get('stripe-signature')
  if (!signature) return new Response('No signature', { status: 400 })

  const body = await req.text()

  // ECHTE Signaturvalidierung
  const valid = await verifyStripeSignature(body, signature, WEBHOOK_SECRET)
  if (!valid) {
    console.error('Ungültige Stripe Signatur — möglicher Angriff!')
    return new Response('Invalid signature', { status: 400 })
  }

  const event = JSON.parse(body)
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // IDEMPOTENZ: Gleiche Stripe Event-ID nie doppelt verarbeiten
  try {
    const { data: existing } = await supabase
      .from('stripe_events_log')
      .select('id')
      .eq('stripe_event_id', event.id)
      .maybeSingle()

    if (existing) {
      console.log(`Event ${event.id} bereits verarbeitet — überspringe`)
      return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200 })
    }

    // Event als "in Bearbeitung" markieren
    await supabase.from('stripe_events_log').insert({
      stripe_event_id: event.id,
      event_type: event.type,
      status: 'processing',
      raw_data: event.data.object,
    }).catch(() => {}) // Falls Tabelle noch nicht existiert — weiter

  } catch (idempErr) {
    console.warn('Idempotenz-Check fehlgeschlagen:', idempErr)
    // Weiter — im Zweifel lieber doppelt als gar nicht
  }

  try {
    switch (event.type) {

      case 'checkout.session.completed': {
        const session = event.data.object
        const { product_type, business_name, email, slug, primary_color, ticket_id } = session.metadata || {}

        // ── In-App Zahlung: Ticket/Bestellung auf 'paid' setzen ──
        if (ticket_id) {
          await supabase.from('tickets').update({
            status: 'paid',
            stripe_payment_intent: session.payment_intent,
          }).eq('id', ticket_id)
          console.log(`✅ Ticket ${ticket_id} bezahlt`)
          break
        }

        if (!product_type || !slug) break

        // Prüfen ob Tenant schon existiert (Idempotenz)
        const { data: existing } = await supabase.from('tenants').select('id').eq('slug', slug).maybeSingle()
        if (existing) { console.log(`Tenant ${slug} existiert bereits`); break }

        // Tenant anlegen
        const { data: tenantId, error: tErr } = await supabase.rpc('create_tenant_with_defaults', {
          p_product_type: product_type,
          p_name: business_name || email,
          p_slug: slug,
          p_email: email,
          p_primary_color: primary_color || '#e8420a',
          p_stripe_customer_id: session.customer || null,
        })
        if (tErr) { console.error('Tenant Fehler:', tErr); break }

        // Demo-Daten
        if (product_type === 'delivery') {
          await supabase.rpc('insert_demo_data', { p_tenant_id: tenantId })
        }

        // Sicheres temporäres Passwort
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#'
        const tempPassword = Array.from(crypto.getRandomValues(new Uint8Array(12))).map(b => chars[b % chars.length]).join('')

        // Admin-User erstellen
        const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { tenant_id: tenantId, role: 'admin', business_name }
        })

        if (!authErr && authData?.user) {
          await supabase.from('tenants').update({ admin_user_id: authData.user.id }).eq('id', tenantId)
        }

        // Welcome E-Mail über zentrale Notification Engine
        const notifUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`
        await fetch(notifUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
          },
          body: JSON.stringify({
            template_name: 'welcome',
            recipient_email: email,
            tenant_id: tenantId,
            variables: {
              name: business_name || email,
              app_url: `https://${slug}.appforge.de`,
              admin_url: `https://${slug}.appforge.de/admin`,
              email,
              temp_password: tempPassword,
            }
          })
        }).catch(e => console.error('Notification Fehler:', e))

        // Audit Log
        await supabase.from('audit_logs').insert({
          action: 'tenant_created_via_stripe',
          new_data: { tenant_id: tenantId, product_type, slug, email, stripe_session: session.id },
        }).catch(() => {})

        console.log(`✅ Tenant vollständig erstellt: ${slug}`)
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object
        if (invoice.customer) {
          await supabase.from('tenants').update({ status: 'suspended' }).eq('stripe_customer_id', invoice.customer)
          console.log(`⚠️ Tenant gesperrt wegen Zahlungsausfall: ${invoice.customer}`)
        }
        break
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object
        await supabase.from('tenants').update({ status: 'cancelled' }).eq('stripe_subscription_id', sub.id)
        console.log(`❌ Tenant gekündigt: ${sub.id}`)
        break
      }
    }

    // Event als erfolgreich markieren
    await supabase.from('stripe_events_log').update({ status: 'completed' })
      .eq('stripe_event_id', event.id).catch(() => {})

    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (e: any) {
    console.error('Webhook Error:', e)
    // Event als fehlgeschlagen markieren
    await supabase.from('stripe_events_log').update({
      status: 'failed',
      error_message: e.message,
    }).eq('stripe_event_id', event.id).catch(() => {})
    return new Response(JSON.stringify({ error: e.message }), { status: 500 })
  }
})
