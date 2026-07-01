import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { CartProvider } from './lib/CartContext'
import { ThemeProvider } from './lib/ThemeContext'
import './styles/design-system.css'

// We will create these components next
import CustomerMenu from './pages/menu/CustomerMenu'
import ItemDetailPage from './pages/menu/ItemDetailPage'
import CartPage from './pages/menu/CartPage'
import BillPage from './pages/menu/BillPage'
import KitchenDisplay from './pages/kitchen/KitchenDisplay'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminLogin from './pages/admin/AdminLogin'
import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'

function AdminProtectedRoute({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return <div className="container flex items-center justify-center" style={{ minHeight: '100vh' }}>
      <div className="loader"></div>
    </div>
  }

  if (!session) {
    return <Navigate to="/admin" replace />
  }

  return children
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <CartProvider>
          <div className="app-container">
            <Toaster position="top-center" toastOptions={{
              style: {
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)'
              }
            }} />
            <Routes>
              <Route path="/" element={<Navigate to="/menu" replace />} />
              <Route path="/menu" element={<CustomerMenu />} />
              <Route path="/item" element={<ItemDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/bill" element={<BillPage />} />
              <Route path="/kitchen" element={
                <AdminProtectedRoute>
                  <KitchenDisplay />
                </AdminProtectedRoute>
              } />
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/dashboard" element={
                <AdminProtectedRoute>
                  <AdminDashboard />
                </AdminProtectedRoute>
              } />
            </Routes>
          </div>
        </CartProvider>
      </Router>
    </ThemeProvider>
  )
}

export default App
