import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  try {
    const {
      product_type,
      name,
      slug,
      email,
      primary_color = '#e8420a',
      stripe_customer_id = null,
      stripe_subscription_id = null,
      admin_password = null, // Optional: wenn gesetzt, wird es als Passwort verwendet
    } = await req.json()

    if (!product_type || !name || !slug || !email) {
      throw new Error('product_type, name, slug, email sind Pflichtfelder')
    }

    // Slug normalisieren
    const cleanSlug = slug.toLowerCase()
      .replace(/[äöüÄÖÜ]/g, (c: string) => ({ ä:'ae',ö:'oe',ü:'ue',Ä:'ae',Ö:'oe',Ü:'ue' })[c] || c)
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

    // Slug-Verfügbarkeit prüfen
    const { data: existing } = await supabase
      .from('tenants')
      .select('id')
      .eq('slug', cleanSlug)
      .maybeSingle()

    if (existing) {
      throw new Error(`Subdomain "${cleanSlug}" ist bereits vergeben. Bitte wähle eine andere.`)
    }

    // Tenant anlegen über DB-Funktion (inkl. Produkt-spezifisches Setup)
    const { data: tenantId, error: fnErr } = await supabase.rpc('create_tenant_with_defaults', {
      p_product_type: product_type,
      p_name: name.trim(),
      p_slug: cleanSlug,
      p_email: email.trim().toLowerCase(),
      p_primary_color: primary_color,
      p_stripe_customer_id: stripe_customer_id,
      p_stripe_subscription_id: stripe_subscription_id,
    })

    if (fnErr) throw fnErr

    // Für Delivery: Demo-Daten einfügen
    if (product_type === 'delivery') {
      await supabase.rpc('insert_demo_data', { p_tenant_id: tenantId }).catch(e => {
        console.warn('Demo-Daten fehlgeschlagen (nicht kritisch):', e.message)
      })
    }

    // Temporäres sicheres Passwort generieren
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#'
    const tempPassword = Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map(b => chars[b % chars.length]).join('')

    // Admin-User in Supabase Auth anlegen
    const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        tenant_id: tenantId,
        role: 'admin',
        business_name: name,
      }
    })

    let adminCreated = false
    if (!authErr && authData?.user) {
      await supabase.from('tenants')
        .update({ admin_user_id: authData.user.id })
        .eq('id', tenantId)
      adminCreated = true
    } else {
      console.warn('Admin-User Erstellung fehlgeschlagen (User existiert möglicherweise bereits):', authErr?.message)
    }

    // Welcome E-Mail über Notification Engine
    const appUrl = `https://${cleanSlug}.appforge.de`
    await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
      },
      body: JSON.stringify({
        template_name: 'welcome',
        recipient_email: email.trim().toLowerCase(),
        tenant_id: tenantId,
        variables: {
          name: name,
          app_url: appUrl,
          admin_url: `${appUrl}/admin`,
          email: email.trim().toLowerCase(),
          temp_password: finalPassword,
        }
      })
    }).catch(e => console.warn('Welcome E-Mail fehlgeschlagen:', e.message))

    // Audit Log
    await supabase.from('audit_logs').insert({
      action: 'tenant_created',
      new_data: { tenant_id: tenantId, product_type, slug: cleanSlug, email },
    }).catch(() => {})

    // Health Log
    await supabase.from('system_health_log').insert({
      component: 'tenant_creation',
      status: 'ok',
      message: `Tenant erstellt: ${cleanSlug} (${product_type})`,
      details: { tenant_id: tenantId, product_type, admin_created: adminCreated },
    }).catch(() => {})

    console.log(`✅ Tenant erstellt: ${cleanSlug} (${product_type})`)

    return new Response(
      JSON.stringify({
        success: true,
        tenant_id: tenantId,
        slug: cleanSlug,
        app_url: appUrl,
        admin_url: `${appUrl}/admin`,
        admin_created: adminCreated,
      }),
      { headers: { ...cors, 'Content-Type': 'application/json' } }
    )

  } catch (e: any) {
    console.error('create-tenant Fehler:', e.message)

    await createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
      .from('system_health_log').insert({
        component: 'tenant_creation',
        status: 'error',
        message: `Tenant-Erstellung fehlgeschlagen: ${e.message}`,
      }).catch(() => {})

    return new Response(
      JSON.stringify({ success: false, error: e.message }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } }
    )
  }
})
