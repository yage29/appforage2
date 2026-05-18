import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const { data: jobs } = await supabase.from('notification_queue').select('*')
    .in('status', ['pending', 'failed']).lte('next_retry_at', new Date().toISOString())
    .lt('retry_count', 3).order('created_at').limit(50)

  if (!jobs?.length) return new Response(JSON.stringify({ processed: 0 }))

  let sent = 0, failed = 0
  for (const job of jobs) {
    await supabase.from('notification_queue').update({ status: 'processing' }).eq('id', job.id)
    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-notification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`, 'apikey': Deno.env.get('SUPABASE_ANON_KEY') || '' },
      body: JSON.stringify({ template_name: job.template_name, recipient_email: job.recipient_email, tenant_id: job.tenant_id, variables: job.variables })
    })
    const result = await res.json().catch(() => ({ success: false, error: 'Parse error' }))
    if (result.success) {
      await supabase.from('notification_queue').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', job.id)
      sent++
    } else {
      const delay = Math.pow(2, job.retry_count) * 5 * 60 * 1000
      await supabase.from('notification_queue').update({ status: job.retry_count >= 2 ? 'failed' : 'pending', retry_count: job.retry_count + 1, last_error: result.error, next_retry_at: new Date(Date.now() + delay).toISOString() }).eq('id', job.id)
      failed++
    }
  }
  return new Response(JSON.stringify({ processed: jobs.length, sent, failed }))
})
