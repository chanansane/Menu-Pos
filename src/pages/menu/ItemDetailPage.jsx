import { useState } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { ChevronLeft, Plus, Minus } from 'lucide-react'
import { useCart } from '../../lib/CartContext'

export default function ItemDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  
  // If navigated directly without state, go back
  if (!location.state || !location.state.menu) {
    return <Navigate to="/menu" replace />
  }

  const { menu, tableId } = location.state
  const { addToCart } = useCart()

  const [noteText, setNoteText] = useState('')
  const [quantity, setQuantity] = useState(1)

  const options = menu.options || []
  
  const [selectedOptions, setSelectedOptions] = useState(() => {
    const initial = {}
    options.forEach((group, index) => {
      if (group.choices && group.choices.length > 0) {
        initial[index] = 0 // Select first choice by default
      }
    })
    return initial
  })

  const getAddedPrice = () => {
    let total = 0
    options.forEach((group, gIndex) => {
      const cIndex = selectedOptions[gIndex]
      if (cIndex !== undefined && group.choices[cIndex]) {
        total += Number(group.choices[cIndex].price) || 0
      }
    })
    return total
  }

  const handleConfirmAddToCart = () => {
    const finalPrice = menu.price + getAddedPrice()

    const optionsArray = []
    options.forEach((group, gIndex) => {
      const cIndex = selectedOptions[gIndex]
      if (cIndex !== undefined && group.choices[cIndex]) {
        optionsArray.push(`${group.name}: ${group.choices[cIndex].name}`)
      }
    })
    
    let finalNotes = optionsArray.join(', ')
    if (noteText.trim()) {
      finalNotes += finalNotes ? ` - ${noteText.trim()}` : noteText.trim()
    }

    addToCart({
      id: menu.id,
      name: menu.name,
      price: finalPrice,
      qty: quantity,
      notes: finalNotes
    })

    // Go back to menu
    navigate(`/menu?table=${tableId}`)
  }

  const calculatedPrice = (menu.price + getAddedPrice()) * quantity

  return (
    <div className="item-detail-page animate-fade-in pb-20">
      <header className="cart-header glass-panel flex items-center" style={{padding: '1rem 1.5rem', position: 'sticky', top: 0, zIndex: 50}}>
        <button className="btn-back" onClick={() => navigate(-1)}>
          <ChevronLeft size={24} />
        </button>
        <h1 className="flex-1 text-center font-bold text-lg">รายละเอียดเมนู</h1>
        <div style={{ width: 40 }}></div>
      </header>

      <main>
        <div className="menu-image w-full" style={{ backgroundImage: `url(${menu.image_url})`, height: '250px', backgroundSize: 'cover', backgroundPosition: 'center' }}></div>
        
        <div className="container" style={{marginTop: '-20px', position: 'relative'}}>
          <div className="glass-panel" style={{padding: '1.5rem', borderRadius: 'var(--radius-lg)'}}>
            <h2 className="text-2xl font-bold">{menu.name}</h2>
            <p className="text-accent font-bold text-xl mb-6">฿{menu.price} <span className="text-sm text-secondary font-normal">(เริ่มต้น)</span></p>

            {/* Dynamic Options */}
            {options.map((group, gIndex) => (
              <div key={gIndex} className="options-section mb-6">
                <h4 className="font-bold mb-3 text-lg">{group.name}</h4>
                <div className="flex flex-wrap gap-2">
                  {group.choices.map((choice, cIndex) => (
                    <label key={cIndex} className="option-radio">
                      <input 
                        type="radio" 
                        name={`option-${gIndex}`} 
                        value={cIndex} 
                        checked={selectedOptions[gIndex] === cIndex} 
                        onChange={() => setSelectedOptions({...selectedOptions, [gIndex]: cIndex})} 
                      />
                      <span className="radio-btn">
                        {choice.name} {Number(choice.price) > 0 ? `(+฿${choice.price})` : ''}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}

            {/* Text Note */}
            <div className="options-section mb-6">
              <h4 className="font-bold mb-3 text-lg">รายละเอียดเพิ่มเติม</h4>
              <textarea 
                className="admin-input w-full" 
                rows="3" 
                placeholder="เช่น ไม่ใส่ผักชี, เผ็ดน้อย, ไม่เค็ม"
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
              ></textarea>
            </div>
          </div>
        </div>
      </main>

      {/* Sticky Bottom Bar */}
      <div className="glass-panel" style={{position: 'fixed', bottom: 0, left: 0, right: 0, padding: '0.75rem 1rem', borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0', zIndex: 100, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <div className="qty-control flex items-center gap-2">
          <button className="btn-icon" onClick={() => setQuantity(q => Math.max(1, q - 1))} style={{ width: 32, height: 32 }}><Minus size={16} /></button>
          <span className="font-bold text-xl" style={{width: '24px', textAlign: 'center'}}>{quantity}</span>
          <button className="btn-icon" onClick={() => setQuantity(q => q + 1)} style={{ width: 32, height: 32 }}><Plus size={16}/></button>
        </div>
        
        <button className="btn btn-primary" onClick={handleConfirmAddToCart} style={{flex: 1, marginLeft: '1rem', padding: '0.75rem', fontSize: '1rem'}}>
          เพิ่มลงตะกร้า ฿{calculatedPrice}
        </button>
      </div>
    </div>
  )
}
