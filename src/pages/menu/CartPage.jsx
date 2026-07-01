import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Plus, Minus, CheckCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useCart } from '../../lib/CartContext'
import toast from 'react-hot-toast'
import './CartPage.css'

export default function CartPage() {
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('table') || 'Unknown'
  const navigate = useNavigate()
  
  const { cart, addToCart, removeFromCart, clearCart, totalPrice } = useCart()
  const [loading, setLoading] = useState(false)

  const placeOrder = async () => {
    if (cart.length === 0) return
    
    setLoading(true)
    try {
      // 1. Insert Order
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert([{
          table_id: tableId,
          total_price: totalPrice,
          status: 'pending'
        }])
        .select()
      
      if (orderError) throw orderError
      
      const newOrderId = orderData[0].id

      // 2. Insert Order Items
      const orderItemsToInsert = cart.map(item => ({
        order_id: newOrderId,
        menu_id: item.menu_id,
        qty: item.qty,
        notes: item.notes || '',
        item_status: 'pending'
      }))

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItemsToInsert)
        
      if (itemsError) throw itemsError

      toast.success(`ออร์เดอร์ส่งเข้าครัวแล้วโต๊ะ ${tableId}!`, { icon: '🧑‍🍳' })
      clearCart()
      navigate(`/bill?table=${tableId}`)
    } catch (error) {
      console.error('Error placing order:', error)
      toast.error('ไม่สามารถสั่งอาหารได้ กรุณาลองใหม่')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="cart-page animate-fade-in">
      <header className="cart-header glass-panel flex items-center">
        <button className="btn-back" onClick={() => navigate(`/menu?table=${tableId}`)}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="flex-1 text-center">ตะกร้าของคุณ</h1>
        <div style={{ width: 40 }}></div> {/* spacer */}
      </header>

      <main className="container">
        {cart.length === 0 ? (
          <div className="empty-cart flex items-center justify-center flex-col">
            <h2 className="text-secondary mt-4">ยังไม่มีเมนูในตะกร้า</h2>
            <button className="btn btn-primary mt-4" onClick={() => navigate(`/menu?table=${tableId}`)}>
              กลับไปเลือกอาหาร
            </button>
          </div>
        ) : (
          <div className="cart-content">
            <div className="cart-items-list glass-panel">
              {cart.map(item => (
                <div key={`${item.menu_id}-${item.notes}`} className="cart-item-row flex justify-between items-center">
                  <div className="item-details">
                    <h4 className="item-name">{item.name}</h4>
                    {item.notes && <p className="text-sm text-secondary mb-1">หมายเหตุ: {item.notes}</p>}
                    <p className="item-price">฿{item.price}</p>
                  </div>
                  <div className="item-controls flex items-center gap-4">
                    <div className="qty-control flex items-center gap-2">
                      <button className="qty-btn" onClick={() => removeFromCart(item.menu_id, item.notes)}><Minus size={14} /></button>
                      <span className="qty-text">{item.qty}</span>
                      <button className="qty-btn" onClick={() => addToCart({id: item.menu_id, price: item.price, notes: item.notes})}><Plus size={14}/></button>
                    </div>
                    <div className="item-total-price">
                      ฿{item.price * item.qty}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary glass-panel mt-4">
              <div className="flex justify-between items-center mb-4 text-lg font-bold">
                <span>ยอดรวมทั้งหมด</span>
                <span className="text-accent">฿{totalPrice}</span>
              </div>
              
              <button 
                className="btn btn-primary w-full btn-large flex justify-center items-center gap-2" 
                onClick={placeOrder}
                disabled={loading}
              >
                {loading ? <div className="loader-small"></div> : <><CheckCircle size={20} /> ยืนยันการสั่งอาหาร</>}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
