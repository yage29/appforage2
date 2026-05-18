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

        // Seiten-Titel
        document.title = data.name

        // Theme-Color (Browser-Adressleiste)
        const tc = document.getElementById('tc')
        if (tc) tc.setAttribute('content', data.primary_color || '#e8420a')

        // PWA Manifest dynamisch updaten mit echtem Business-Namen
        const manifest = {
          name: data.name,
          short_name: data.name.length > 12 ? data.name.slice(0, 12) + '…' : data.name,
          description: data.name + ' — Ihre App',
          start_url: '/?slug=' + slug,
          display: 'standalone',
          background_color: data.primary_color || '#e8420a',
          theme_color: data.primary_color || '#e8420a',
          orientation: 'portrait',
          icons: [
            { src: '/icons/icon-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
            { src: '/icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
          ]
        }
        const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.querySelector('link[rel="manifest"]')
        if (link) link.setAttribute('href', url)
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])
  return { tenant, loading, error }
}
