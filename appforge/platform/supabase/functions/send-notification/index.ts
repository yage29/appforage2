import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const RESEND_KEY = Deno.env.get('RESEND_API_KEY')
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'AppForge <noreply@appforge.de>'

function renderTemplate(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (t, [key, val]) => t.replaceAll(`{{${key}}}`, String(val || '')),
    template
  )
}

async function sendViaResend(to: string, subject: string, html: string): Promise<{ id?: string; error?: string }> {
  if (!RESEND_KEY) {
    console.warn('RESEND_API_KEY fehlt')
    return { error: 'No RESEND_API_KEY configured' }
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, html }),
    })
    const data = await res.json()
    if (!res.ok) return { error: data.message || `Resend HTTP ${res.status}` }
    return { id: data.id }
  } catch (e: any) {
    return { error: e.message }
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  try {
    const body = await req.json()
    const { template_name, recipient_email, tenant_id, variables = {}, queue = false } = body

    if (!template_name || !recipient_email) throw new Error('template_name und recipient_email erforderlich')

    // Wenn queue=true → in Queue einstellen statt sofort senden
    if (queue) {
      await supabase.from('notification_queue').insert({
        tenant_id: tenant_id || null,
        template_name,
        recipient_email,
        variables,
        status: 'pending',
        next_retry_at: new Date().toISOString(),
      })
      return new Response(JSON.stringify({ success: true, queued: true }), {
        headers: { ...cors, 'Content-Type': 'application/json' }
      })
    }

    // Template laden
    const { data: template, error: tmplErr } = await supabase
      .from('notification_templates')
      .select('subject, html_template')
      .eq('name', template_name)
      .single()

    if (tmplErr || !template) throw new Error(`Template "${template_name}" nicht gefunden`)

    const subject = renderTemplate(template.subject, variables)
    const html    = renderTemplate(template.html_template, variables)

    // Log anlegen
    const { data: log } = await supabase.from('notification_log').insert({
      tenant_id: tenant_id || null,
      template_name,
      recipient_email,
      subject,
      status: 'pending',
    }).select().single()

    // Senden
    const result = await sendViaResend(recipient_email, subject, html)

    // Log aktualisieren
    await supabase.from('notification_log').update({
      status: result.error ? 'failed' : 'sent',
      error_message: result.error || null,
      resend_id: result.id || null,
      sent_at: result.error ? null : new Date().toISOString(),
    }).eq('id', log?.id).catch(() => {})

    // Health Log
    await supabase.from('system_health_log').insert({
      component: 'notification',
      status: result.error ? 'error' : 'ok',
      message: result.error ? `E-Mail fehlgeschlagen: ${template_name} → ${recipient_email}` : `E-Mail gesendet: ${template_name} → ${recipient_email}`,
      details: { template_name, recipient_email, resend_id: result.id },
    }).catch(() => {})

    if (result.error) {
      return new Response(JSON.stringify({ success: false, error: result.error }), {
        status: 500, headers: { ...cors, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({ success: true, id: result.id }), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    })

  } catch (e: any) {
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' }
    })
  }
})
