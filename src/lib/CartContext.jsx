import { createContext, useContext, useState } from 'react'

const CartContext = createContext()

export function CartProvider({ children }) {
  const [cart, setCart] = useState([])

  const addToCart = (menu) => {
    setCart(prev => {
      // Find item with same ID AND same notes (options)
      const existing = prev.find(item => 
        (item.menu_id === menu.id || item.menu_id === menu.menu_id) && 
        item.notes === menu.notes
      )
      
      if (existing) {
        return prev.map(item => 
          ((item.menu_id === menu.id || item.menu_id === menu.menu_id) && item.notes === menu.notes)
            ? { ...item, qty: item.qty + (menu.qty || 1) } 
            : item
        )
      }
      return [...prev, { 
        menu_id: menu.id || menu.menu_id, 
        name: menu.name, 
        price: menu.price, 
        qty: menu.qty || 1, 
        notes: menu.notes || '' 
      }]
    })
  }

  const removeFromCart = (menuId, notes = '') => {
    setCart(prev => {
      const existing = prev.find(item => item.menu_id === menuId && item.notes === notes)
      if (!existing) return prev
      if (existing.qty === 1) {
        return prev.filter(item => !(item.menu_id === menuId && item.notes === notes))
      }
      return prev.map(item => 
        (item.menu_id === menuId && item.notes === notes) 
          ? { ...item, qty: item.qty - 1 } 
          : item
      )
    })
  }

  const clearCart = () => setCart([])

  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.qty), 0)

  return (
    <CartContext.Provider value={{ cart, addToCart, removeFromCart, clearCart, totalPrice }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
