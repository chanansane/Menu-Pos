import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Plus, Minus, ChefHat, Receipt, Moon, Sun } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useCart } from '../../lib/CartContext'
import { useTheme } from '../../lib/ThemeContext'
import './CustomerMenu.css'

export default function CustomerMenu() {
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('table') || 'Unknown Table'
  const navigate = useNavigate()
  
  const { cart, addToCart } = useCart()
  const { theme, toggleTheme } = useTheme()
  const [menus, setMenus] = useState([])
  const [loading, setLoading] = useState(true)
  const [showHeader, setShowHeader] = useState(true)
  const [lastScrollY, setLastScrollY] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด')

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY > lastScrollY && currentScrollY > 50) {
        setShowHeader(false) // เลื่อนลง
      } else {
        setShowHeader(true) // เลื่อนขึ้น
      }
      setLastScrollY(currentScrollY)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [lastScrollY])

  const fetchMenus = async () => {
    try {
      const { data, error } = await supabase.from('menus').select('*').order('id')
      if (error) throw error
      if (data && data.length > 0) {
        setMenus(data)
      }
    } catch (err) {
      console.error('Error fetching menus:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMenus()

    // Realtime subscription for menu changes (e.g. Sold out toggle)
    const sub = supabase.channel('customer_menus')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, fetchMenus)
      .subscribe()

    return () => supabase.removeChannel(sub)
  }, [])

      // Functions like addToCart, removeFromCart, placeOrder are removed from here
      // because they are now handled by CartContext and CartPage

  if (loading) return <div className="loading-screen flex items-center justify-center h-screen"><div className="loader"></div></div>

  const handleOpenItem = (menu) => {
    navigate('/item', { state: { menu, tableId } })
  }

  const categories = ['ทั้งหมด', ...new Set(menus.map(m => m.category).filter(Boolean))]
  const filteredMenus = selectedCategory === 'ทั้งหมด' 
    ? menus 
    : menus.filter(m => m.category === selectedCategory)

  return (
    <>
      <div className="customer-menu animate-fade-in">
        <header className={`menu-header glass-panel flex justify-between items-center ${showHeader ? '' : 'header-hidden'}`}>
          <div className="flex items-center gap-2">
            <ChefHat size={24} className="text-accent" />
            <h1 className="text-gradient">HALAL FOOD</h1>
          </div>
          <div className="flex items-center gap-3">
            <button className="theme-toggle-btn" onClick={toggleTheme} title="เปลี่ยนธีม">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button className="theme-toggle-btn flex items-center gap-1" onClick={() => navigate(`/bill?table=${tableId}`)} title="ดูบิลของคุณ" style={{ width: 'auto', height: 32, padding: '0 12px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>บิล</span>
            </button>
            <div className="table-badge glass-panel">Table {tableId}</div>
          </div>
        </header>

        {/* Category Tabs */}
        <div className="category-scroll-container">
          <div className="category-tabs flex gap-2 px-4 mb-4 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
            {categories.map(cat => (
              <button 
                key={cat}
                className={`px-5 py-3 whitespace-nowrap text-base font-bold transition-colors ${
                  selectedCategory === cat 
                    ? 'bg-accent text-white' 
                    : 'glass-panel text-secondary'
                }`}
                style={{ border: selectedCategory === cat ? 'none' : '1px solid var(--border-color)' }}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <main className="container menu-grid">
          {filteredMenus.map(menu => (
            <div 
              key={menu.id} 
              className={`menu-card glass-panel ${menu.is_sold_out ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`} 
              onClick={() => {
                if (!menu.is_sold_out) handleOpenItem(menu)
              }}
            >
              <div className="menu-image" style={{ overflow: 'hidden', background: 'var(--bg-tertiary)', position: 'relative' }}>
                <img src={menu.image_url} alt={menu.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: menu.is_sold_out ? 'grayscale(100%)' : 'none' }} />
                {menu.is_sold_out && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <span className="bg-danger text-white font-bold px-4 py-2 rounded-full text-sm">หมด (Sold Out)</span>
                  </div>
                )}
              </div>
              <div className="menu-info">
                <h3 className="menu-name">{menu.name}</h3>
                {menu.description && (
                  <p className="menu-desc">{menu.description}</p>
                )}
                <div className="flex justify-between items-center mt-2">
                  <span className={`menu-price font-bold text-xl ${menu.is_sold_out ? 'text-secondary' : 'text-accent'}`}>฿{menu.price}</span>
                </div>
              </div>
            </div>
          ))}
          {filteredMenus.length === 0 && (
            <div className="text-center text-secondary py-10 glass-panel">
              ไม่พบเมนูในหมวดหมู่นี้
            </div>
          )}
        </main>
      </div>

      {/* Floating Cart Button */}
      {cart.length > 0 && (
        <button className="floating-cart-btn btn-primary" onClick={() => navigate(`/cart?table=${tableId}`)}>
          <ShoppingCart size={24} />
          <span className="cart-badge">{cart.reduce((acc, item) => acc + item.qty, 0)}</span>
        </button>
      )}
    </>
  )
}
