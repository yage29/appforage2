import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const getSlug = () => {
  const p = new URLSearchParams(window.location.search)
  if (p.get('slug')) return p.get('slug')
  const parts = window.location.hostname.split('.')
  if (parts.length >= 3) return parts[0]
  return import.meta.env.VITE_TENANT_SLUG || null
}

export function useTenant() {
  const [tenant, setTenant] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  useEffect(() => {
    const slug = getSlug()
    if (!slug) { setError('Keine Subdomain'); setLoading(false); return }
    supabase.from('tenants').select('*').eq('slug', slug).eq('status', 'active').single()
      .then(({ data, error: e }) => {
        if (e || !data) { setError('App nicht gefunden'); return }
        setTenant(data)
        document.title = data.name
        document.getElementById('tc')?.setAttribute('content', data.primary_color || '#e8420a')
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])
  return { tenant, loading, error }
}
