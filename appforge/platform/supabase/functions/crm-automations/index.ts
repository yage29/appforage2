import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// CRM Automatismen - als täglicher Cron Job laufen lassen
// Supabase → SQL Editor:
// select cron.schedule('crm-automations', '0 9 * * *',
//   $$select net.http_post(url:='https://PROJEKT.supabase.co/functions/v1/crm-automations',
//   headers:='{"Authorization":"Bearer SERVICE_KEY"}'::jsonb)$$);

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const results = { birthday: 0, reactivation: 0, errors: 0 }

  // ── 1. GEBURTSTAGS-E-MAILS ──────────────────────────
  try {
    const today = new Date()
    const todayMMDD = `${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`

    // Alle Kunden mit Geburtstag heute (month-day match)
    const { data: birthdays } = await supabase
      .from('crm_customers')
      .select('id, name, email, tenant_id, tenants(name)')
      .not('email', 'is', null)
      .not('birthday', 'is', null)
      .eq('status', 'active')
      .filter('birthday', 'like', `%-${todayMMDD}`) // YYYY-MM-DD format

    for (const customer of birthdays || []) {
      if (!customer.email) continue
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
        },
        body: JSON.stringify({
          template_name: 'birthday',
          recipient_email: customer.email,
          tenant_id: customer.tenant_id,
          variables: {
            name: customer.name || 'lieber Kunde',
            business_name: (customer.tenants as any)?.name || 'Ihr Geschäft',
          }
        })
      }).catch(() => {})

      // Aktivität eintragen
      await supabase.from('crm_activities').insert({
        tenant_id: customer.tenant_id,
        customer_id: customer.id,
        type: 'birthday',
        title: '🎂 Geburtstags-E-Mail gesendet',
      }).catch(() => {})

      results.birthday++
    }
  } catch (e) {
    console.error('Birthday automation error:', e)
    results.errors++
  }

  // ── 2. WIEDERKEHR-E-MAILS (30 Tage inaktiv) ──────────
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()

    // Kunden die 30-60 Tage nicht mehr da waren (nicht schon 60+ Tage)
    const { data: inactive } = await supabase
      .from('crm_customers')
      .select('id, name, email, tenant_id, last_visit, tenants(name)')
      .not('email', 'is', null)
      .eq('status', 'active')
      .lt('last_visit', thirtyDaysAgo)
      .gte('last_visit', sixtyDaysAgo) // Nicht zu lang weg

    for (const customer of inactive || []) {
      if (!customer.email) continue

      // Prüfe ob wir schon in letzten 30 Tagen eine Reactivation geschickt haben
      const { data: recentActivity } = await supabase
        .from('crm_activities')
        .select('id')
        .eq('customer_id', customer.id)
        .eq('title', '📧 Wiederkehr-E-Mail gesendet')
        .gte('created_at', thirtyDaysAgo)
        .maybeSingle()

      if (recentActivity) continue // Bereits gesendet

      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
        },
        body: JSON.stringify({
          template_name: 'reactivation',
          recipient_email: customer.email,
          tenant_id: customer.tenant_id,
          variables: {
            name: customer.name || 'lieber Kunde',
            business_name: (customer.tenants as any)?.name || 'Ihr Geschäft',
            days_since: String(Math.floor((Date.now() - new Date(customer.last_visit).getTime()) / 86400000)),
          }
        })
      }).catch(() => {})

      await supabase.from('crm_activities').insert({
        tenant_id: customer.tenant_id,
        customer_id: customer.id,
        type: 'email',
        title: '📧 Wiederkehr-E-Mail gesendet',
        description: 'Automatisch nach 30 Tagen Inaktivität',
      }).catch(() => {})

      results.reactivation++
    }
  } catch (e) {
    console.error('Reactivation automation error:', e)
    results.errors++
  }

  console.log('CRM Automations:', results)
  return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } })
})
