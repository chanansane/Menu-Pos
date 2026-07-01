import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { ChefHat, CheckCircle, Clock, AlertCircle, Moon, Sun, LogOut } from 'lucide-react'
import { useTheme } from '../../lib/ThemeContext'
import toast from 'react-hot-toast'
import './KitchenDisplay.css'

export default function KitchenDisplay() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/admin')
  }

  useEffect(() => {
    // 1. Fetch initial pending/cooking orders
    const fetchOrders = async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select(`
            id, table_id, status, created_at,
            order_items ( id, menu_id, qty, notes, item_status, menus (name) )
          `)
          .in('status', ['pending', 'cooking'])
          .order('created_at', { ascending: true })

        if (error) throw error
        
        // Transform data if needed, or mock if none
        if (data && data.length > 0) {
            setOrders(data)
        } else {
            setOrders([
                {
                    id: 1, table_id: '5', status: 'pending', created_at: new Date().toISOString(),
                    order_items: [
                        { id: 101, qty: 2, notes: 'Medium Rare', item_status: 'pending', menus: { name: 'Premium Wagyu Steak' } },
                        { id: 102, qty: 1, notes: 'No ice', item_status: 'pending', menus: { name: 'Matcha Latte' } }
                    ]
                },
                {
                    id: 2, table_id: '12', status: 'cooking', created_at: new Date(Date.now() - 600000).toISOString(),
                    order_items: [
                        { id: 103, qty: 1, notes: '', item_status: 'cooking', menus: { name: 'Truffle Pasta' } }
                    ]
                }
            ])
        }
      } catch (err) {
        console.error('Error fetching orders:', err)
        // Fallback mock data
        setOrders([
            {
                id: 1, table_id: '5', status: 'pending', created_at: new Date().toISOString(),
                order_items: [
                    { id: 101, qty: 2, notes: 'Medium Rare', item_status: 'pending', menus: { name: 'Premium Wagyu Steak' } },
                    { id: 102, qty: 1, notes: 'No ice', item_status: 'pending', menus: { name: 'Matcha Latte' } }
                ]
            }
        ])
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()

    // 2. Subscribe to realtime changes
    const subscription = supabase
      .channel('kitchen_orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchOrders)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, fetchOrders)
      .subscribe()

    return () => {
      supabase.removeChannel(subscription)
    }
  }, [])

  const updateOrderStatus = async (orderId, newStatus) => {
    // Optimistic UI update
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
    
    try {
      const { error } = await supabase.from('orders').update({ status: newStatus }).eq('id', orderId)
      if (error) throw error
      toast.success(`Order #${orderId} moved to ${newStatus}`)
    } catch (err) {
      console.error(err)
      toast.error('Failed to update status')
    }
  }

  const updateItemStatus = async (orderId, itemId, newStatus) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order
      return {
        ...order,
        order_items: order.order_items.map(item => item.id === itemId ? { ...item, item_status: newStatus } : item)
      }
    }))
    try {
      const { error } = await supabase.from('order_items').update({ item_status: newStatus }).eq('id', itemId)
      if (error) throw error
    } catch (err) {
      console.error(err)
      toast.error('Failed to update item')
    }
  }

  const formatTime = (isoString) => {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  if (loading) return <div className="flex items-center justify-center" style={{height: '100vh'}}><div className="loader"></div></div>

  return (
    <div className="kitchen-layout animate-fade-in" style={{minHeight: '100vh'}}>
      <header className="kitchen-header glass-panel flex justify-between items-center mb-6" style={{padding: '1.5rem', borderRadius: 0, borderTop: 0, borderLeft: 0, borderRight: 0}}>
        <div className="flex items-center gap-2">
          <ChefHat size={32} className="text-accent" />
          <h1>Kitchen Display System</h1>
        </div>
        <div className="flex gap-4 items-center">
          <button className="theme-toggle-btn" onClick={toggleTheme} title="เปลี่ยนธีม">
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="nav-item text-danger" onClick={handleLogout} style={{ border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
            <LogOut size={20} /> ออกจากระบบ
          </button>
          <div className="live-badge flex items-center gap-2">
            <span className="pulsing-dot"></span>
            Live Updates
          </div>
        </div>
      </header>

      <main className="kitchen-grid">
        {orders.map(order => (
          <div key={order.id} className={`ticket glass-panel ${order.status === 'cooking' ? 'ticket-cooking' : ''}`}>
            <div className="ticket-header flex justify-between items-center">
              <h2>Table {order.table_id}</h2>
              <div className="flex items-center gap-2 text-secondary">
                <Clock size={16} />
                <span>{formatTime(order.created_at)}</span>
              </div>
            </div>

            <div className="ticket-items">
              {order.order_items.map(item => (
                <div key={item.id} className={`ticket-item ${item.item_status === 'done' ? 'item-done' : ''}`}
                     onClick={() => updateItemStatus(order.id, item.id, item.item_status === 'done' ? 'pending' : 'done')}>
                  <div className="flex justify-between items-start">
                    <div className="flex gap-2">
                      <span className="qty-badge">{item.qty}x</span>
                      <span className="item-name">{item.menus?.name || 'Unknown Item'}</span>
                    </div>
                    {item.item_status === 'done' && <CheckCircle size={18} className="text-success" />}
                  </div>
                  {item.notes && <p className="item-notes">📝 {item.notes}</p>}
                </div>
              ))}
            </div>

            <div className="ticket-actions mt-4">
              {order.status === 'pending' && (
                <button className="btn btn-primary w-full" onClick={() => updateOrderStatus(order.id, 'cooking')}>
                  Start Cooking
                </button>
              )}
              {order.status === 'cooking' && (
                <button className="btn btn-success w-full" onClick={() => updateOrderStatus(order.id, 'ready')}>
                  Mark as Ready
                </button>
              )}
            </div>
          </div>
        ))}

        {orders.length === 0 && (
          <div className="empty-state">
            <h2>No pending orders</h2>
            <p className="text-secondary">Kitchen is clear!</p>
          </div>
        )}
      </main>
    </div>
  )
}
