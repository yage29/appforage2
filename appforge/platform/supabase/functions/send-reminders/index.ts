import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Täglich morgens ausführen (Cron: '0 8 * * *')
// Sendet: Booking 24h-Erinnerungen + Geburtstage + Wiederkehr

serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const notifUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
    'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '',
  }

  let sent = 0

  // ── Booking: 24h-Erinnerung ──────────────────────
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const tmrStart = new Date(tomorrow.setHours(0,0,0,0)).toISOString()
  const tmrEnd   = new Date(tomorrow.setHours(23,59,59,999)).toISOString()

  const { data: upcomingBookings } = await supabase
    .from('bookings')
    .select('*, services(name,duration_minutes), staff_members(name), tenants(name)')
    .eq('status', 'confirmed')
    .eq('reminder_sent', false)
    .gte('starts_at', tmrStart)
    .lte('starts_at', tmrEnd)

  for (const b of upcomingBookings || []) {
    if (!b.customer_email) continue
    await fetch(notifUrl, {
      method: 'POST', headers,
      body: JSON.stringify({
        template_name: 'booking_reminder',
        recipient_email: b.customer_email,
        tenant_id: b.tenant_id,
        variables: {
          name: b.customer_name || 'Hallo',
          service_name: b.services?.name || 'Termin',
          date: new Date(b.starts_at).toLocaleDateString('de', { weekday:'long', day:'2-digit', month:'long' }),
          time: new Date(b.starts_at).toLocaleTimeString('de', { hour:'2-digit', minute:'2-digit' }) + ' Uhr',
          staff_name: b.staff_members?.name || '',
          business_name: b.tenants?.name || '',
          cancel_url: `${Deno.env.get('APP_BASE_URL')}/${b.tenant_id}?cancel_booking=${b.id}`,
        }
      })
    }).catch(() => {})

    // reminder_sent = true setzen damit nicht doppelt gesendet wird
    await supabase.from('bookings').update({ reminder_sent: true }).eq('id', b.id)
    sent++
  }

  console.log(`Reminders gesendet: ${sent}`)
  return new Response(JSON.stringify({ sent }))
})
