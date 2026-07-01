import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Receipt, Clock, ChefHat, CheckCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import './BillPage.css'

export default function BillPage() {
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('table') || 'Unknown'
  const navigate = useNavigate()
  
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchOrders = async () => {
    try {
      // Fetch orders for this table that are not paid
      const { data, error } = await supabase
        .from('orders')
        .select(`
          id, status, total_price, created_at,
          order_items ( id, qty, item_status, notes, menus ( name ) )
        `)
        .eq('table_id', tableId)
        .neq('status', 'paid')
        .order('created_at', { ascending: false })

      if (error) throw error
      setOrders(data || [])
    } catch (err) {
      console.error('Error fetching bills:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()

    // Realtime updates for order status
    const subscription = supabase
      .channel('customer_bill')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `table_id=eq.${tableId}` }, fetchOrders)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'order_items' }, fetchOrders)
      .subscribe()

    return () => {
      supabase.removeChannel(subscription)
    }
  }, [tableId])

  const getStatusDisplay = (status) => {
    switch (status) {
      case 'pending': return <span className="status-badge status-pending"><Clock size={14}/> รอรับออร์เดอร์</span>
      case 'cooking': return <span className="status-badge status-cooking"><ChefHat size={14}/> กำลังทำ</span>
      case 'ready': return <span className="status-badge status-ready"><CheckCircle size={14}/> พร้อมเสิร์ฟ</span>
      case 'served': return <span className="status-badge status-served">เสิร์ฟแล้ว</span>
      default: return <span className="status-badge">{status}</span>
    }
  }

  const grandTotal = orders.reduce((sum, order) => sum + Number(order.total_price), 0)

  return (
    <div className="bill-page animate-fade-in">
      <header className="cart-header glass-panel flex items-center">
        <button className="btn-back" onClick={() => navigate(`/menu?table=${tableId}`)}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="flex-1 text-center flex items-center justify-center gap-2">
          <Receipt size={24} className="text-accent" /> บิลโต๊ะ {tableId}
        </h1>
        <div style={{ width: 40 }}></div>
      </header>

      <main className="container">
        {loading ? (
          <div className="flex justify-center py-10"><div className="loader"></div></div>
        ) : orders.length === 0 ? (
          <div className="empty-cart flex items-center justify-center flex-col">
            <Receipt size={48} className="text-secondary mb-4" />
            <h2 className="text-secondary">ยังไม่มีรายการอาหาร</h2>
            <button className="btn btn-primary mt-4" onClick={() => navigate(`/menu?table=${tableId}`)}>
              กลับไปสั่งอาหาร
            </button>
          </div>
        ) : (
          <div className="bill-content">
            {orders.map((order, index) => (
              <div key={order.id} className="bill-card glass-panel mb-4">
                <div className="bill-card-header flex justify-between items-center">
                  <div>
                    <h3 className="font-bold">ออร์เดอร์ #{order.id}</h3>
                    <p className="text-secondary text-sm">
                      เวลา {new Date(order.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                  {getStatusDisplay(order.status)}
                </div>
                
                <div className="bill-items mt-4">
                  {/* We use the JSONB items if order_items relation fails or is empty, for fallback safety */}
                  {(order.order_items && order.order_items.length > 0) ? (
                    order.order_items.map(item => (
                      <div key={item.id} className="py-3 border-b border-color-light last-no-border">
                        <div className="flex justify-between items-start">
                          <div className="flex gap-2 items-center">
                            <span className="qty-badge-small">{item.qty}x</span>
                            <div>
                              <span className={item.item_status === 'done' ? 'text-success font-bold' : 'font-bold'}>
                                {item.menus?.name || 'Unknown Item'}
                              </span>
                              {item.notes && <p className="text-sm text-secondary mt-1">หมายเหตุ: {item.notes}</p>}
                            </div>
                          </div>
                          {item.item_status === 'done' && <CheckCircle size={16} className="text-success mt-1" />}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-secondary text-sm py-2">ไม่พบรายการอาหาร</div>
                  )}
                </div>
                
                <div className="bill-card-footer mt-4 flex justify-between items-center font-bold">
                  <span>รวมออร์เดอร์นี้</span>
                  <span className="text-accent">฿{order.total_price}</span>
                </div>
              </div>
            ))}

            <div className="grand-total-panel glass-panel mt-6 flex justify-between items-center">
              <span className="text-xl">ยอดรวมทั้งโต๊ะ</span>
              <span className="text-xl text-accent font-bold">฿{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
