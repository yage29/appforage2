import React, { Suspense, lazy, useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { supabase } from './lib/supabase'
import { ErrorBoundary } from './components/ErrorBoundary'

const CustomerApp = lazy(() => import('./pages/customer/CustomerApp'))
const AdminLogin  = lazy(() => import('./pages/admin/AdminLogin'))
const AdminApp    = lazy(() => import('./pages/admin/AdminApp'))
const DriverApp   = lazy(() => import('./pages/driver/DriverApp'))

function Loader() {
  return <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#f5f2ee' }}>
    <div style={{ width:28, height:28, border:'3px solid #e8420a', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
    <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
  </div>
}

function AdminGuard({ children }) {
  const [user, setUser] = useState(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setUser(session?.user ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])
  if (user === undefined) return <Loader />
  return user ? children : <Navigate to="/admin/login" replace />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster position="bottom-center" toastOptions={{ style: { fontFamily:'DM Sans,sans-serif', fontSize:13 } }} />
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/*"     element={<AdminGuard><AdminApp /></AdminGuard>} />
            <Route path="/driver/*"    element={<DriverApp />} />
            <Route path="/*"           element={<CustomerApp />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
