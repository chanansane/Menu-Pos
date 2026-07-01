import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { LayoutDashboard, Users, UtensilsCrossed, Settings, Plus, Minus, Edit, Trash2, QrCode, CheckCircle, Receipt, History, Moon, Sun, Menu, X, TrendingUp, Printer, Ban, Check, Download, Banknote, Smartphone, CreditCard, LogOut } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import toast from 'react-hot-toast'
import DatePickerModule from "react-multi-date-picker"
const DatePicker = DatePickerModule.default || DatePickerModule;
import { useTheme } from '../../lib/ThemeContext'
import './AdminDashboard.css'

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [menus, setMenus] = useState([])
  const [activeOrders, setActiveOrders] = useState([])
  const [activeTables, setActiveTables] = useState([])
  const [historyOrders, setHistoryOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [startDate, setStartDate] = useState(() => new Date())
  const [endDate, setEndDate] = useState(() => new Date())
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/admin')
  }

  // QR Code State
  const [qrTableNumber, setQrTableNumber] = useState('1')
  
  // Menu Modal State
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false)
  const [editingMenuId, setEditingMenuId] = useState(null)
  const [menuForm, setMenuForm] = useState({ name: '', price: '', category: 'อาหารจานเดียว', description: '', options: [], image_url: '', imageFile: null, is_sold_out: false })
  const [uploadingImage, setUploadingImage] = useState(false)

  // Edit Order State
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false)
  const [editOrderForm, setEditOrderForm] = useState(null)
  const [selectedAddMenuId, setSelectedAddMenuId] = useState('')

  // Print State
  const [printingTable, setPrintingTable] = useState(null)
  
  const handlePrintReceipt = (table) => {
    setPrintingTable(table)
    setTimeout(() => {
      window.print()
      setPrintingTable(null)
    }, 100)
  }

  // Payment Method Modal state
  const [paymentModal, setPaymentModal] = useState(null) // { orderIds, tableId, total }
  const [paymentMethod, setPaymentMethod] = useState('cash')

  // Sound notification
  const playNotificationSound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const oscillator = ctx.createOscillator()
      const gainNode = ctx.createGain()
      oscillator.connect(gainNode)
      gainNode.connect(ctx.destination)
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(880, ctx.currentTime)
      oscillator.frequency.setValueAtTime(1100, ctx.currentTime + 0.1)
      gainNode.gain.setValueAtTime(0.3, ctx.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
      oscillator.start(ctx.currentTime)
      oscillator.stop(ctx.currentTime + 0.4)
    } catch (e) { /* ignore if browser blocks */ }
  }

  const addOptionGroup = () => {
    setMenuForm({
      ...menuForm,
      options: [...menuForm.options, { name: '', choices: [{ name: '', price: 0 }] }]
    })
  }

  const removeOptionGroup = (groupIndex) => {
    const newOptions = [...menuForm.options]
    newOptions.splice(groupIndex, 1)
    setMenuForm({ ...menuForm, options: newOptions })
  }

  const updateOptionGroupName = (groupIndex, name) => {
    const newOptions = [...menuForm.options]
    newOptions[groupIndex].name = name
    setMenuForm({ ...menuForm, options: newOptions })
  }

  const addChoice = (groupIndex) => {
    const newOptions = [...menuForm.options]
    newOptions[groupIndex].choices.push({ name: '', price: 0 })
    setMenuForm({ ...menuForm, options: newOptions })
  }

  const removeChoice = (groupIndex, choiceIndex) => {
    const newOptions = [...menuForm.options]
    newOptions[groupIndex].choices.splice(choiceIndex, 1)
    setMenuForm({ ...menuForm, options: newOptions })
  }

  const updateChoice = (groupIndex, choiceIndex, field, value) => {
    const newOptions = [...menuForm.options]
    newOptions[groupIndex].choices[choiceIndex][field] = value
    setMenuForm({ ...menuForm, options: newOptions })
  }

  const fetchMenus = async () => {
    const { data } = await supabase.from('menus').select('*').order('id')
    if (data) setMenus(data)
  }

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      await fetchMenus()
      
      const { data: ordersData } = await supabase
        .from('orders')
        .select(`*, order_items (id, menu_id, qty, notes, menus(name, price))`)
        .order('created_at', { ascending: false })

      if (ordersData) {
        const pendingOrders = ordersData.filter(o => o.status !== 'paid' && o.status !== 'cancelled')
        setActiveOrders(pendingOrders)
        setHistoryOrders(ordersData.filter(o => o.status === 'paid'))

        // Group by table
        const tablesMap = {}
        pendingOrders.forEach(order => {
          if (!tablesMap[order.table_id]) {
            tablesMap[order.table_id] = {
              table_id: order.table_id,
              total_price: 0,
              created_at: order.created_at,
              orders: []
            }
          }
          tablesMap[order.table_id].orders.push(order)
          tablesMap[order.table_id].total_price += Number(order.total_price)
          if (new Date(order.created_at) < new Date(tablesMap[order.table_id].created_at)) {
            tablesMap[order.table_id].created_at = order.created_at
          }
        })
        setActiveTables(Object.values(tablesMap).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
      }
    } catch (err) {
      console.error(err)
    } finally {
      if (showLoading) setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()

    // Realtime subscriptions — listen to orders, order_items, and menus
    const sub = supabase.channel('admin_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        console.log('Realtime Order Event:', payload)
        if (payload.eventType === 'INSERT') {
          toast.success('🛎️ มีออร์เดอร์ใหม่เข้า!')
          playNotificationSound()
        }
        fetchData(false)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, (payload) => {
        console.log('Realtime Order Item Event:', payload)
        fetchData(false)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, (payload) => {
        console.log('Realtime Menu Event:', payload)
        fetchMenus()
      })
      .subscribe((status) => {
        console.log('Realtime Subscription Status:', status)
      })

    return () => supabase.removeChannel(sub)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // --- Cashier Actions ---
  const openPaymentModal = (orderIds, tableId, total) => {
    setPaymentModal({ orderIds, tableId, total })
    setPaymentMethod('cash')
  }

  const confirmPayment = async () => {
    if (!paymentModal) return
    const { orderIds, tableId } = paymentModal
    try {
      const { error } = await supabase.from('orders')
        .update({ status: 'paid', payment_method: paymentMethod })
        .in('id', orderIds)
      if (error) throw error
      toast.success(`บิลโต๊ะ ${tableId} ชำระเงินเรียบร้อยแล้ว`, { icon: '💰' })
      setPaymentModal(null)
      fetchData(false)
    } catch (err) {
      console.error(err)
      toast.error('เกิดข้อผิดพลาดในการบันทึก')
    }
  }

  const exportCSV = () => {
    const headers = ['\u0e2d\u0e2d\u0e23\u0e4c\u0e40\u0e14\u0e2d\u0e23\u0e4c ID', '\u0e42\u0e15\u0e4a\u0e30', '\u0e22\u0e2d\u0e14\u0e23\u0e27\u0e21 (\u0e1a\u0e32\u0e17)', '\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07\u0e0a\u0e33\u0e23\u0e30', '\u0e27\u0e31\u0e19\u0e17\u0e35\u0e48', '\u0e40\u0e27\u0e25\u0e32']
    const rows = historyOrders.map(o => {
      const d = new Date(o.created_at)
      return [
        o.id,
        o.table_id,
        o.total_price,
        o.payment_method || '\u0e44\u0e21\u0e48\u0e23\u0e30\u0e1a\u0e38',
        d.toLocaleDateString('th-TH'),
        d.toLocaleTimeString('th-TH')
      ]
    })
    const csvContent = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `\u0e23\u0e32\u0e22\u0e07\u0e32\u0e19\u0e22\u0e2d\u0e14\u0e02\u0e32\u0e22_${new Date().toLocaleDateString('th-TH').replace(/\//g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('\u0e14\u0e32\u0e27\u0e19\u0e4c\u0e42\u0e2b\u0e25\u0e14\u0e23\u0e32\u0e22\u0e07\u0e32\u0e19\u0e40\u0e23\u0e35\u0e22\u0e1a\u0e23\u0e49\u0e2d\u0e22\u0e41\u0e25\u0e49\u0e27', { icon: '\ud83d\udcca' })
  }

  // --- Order History Actions ---
  const deleteOrderHistory = async (orderId) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ที่จะลบประวัติออร์เดอร์ #${orderId} แบบถาวร?`)) return
    try {
      const { error: itemError } = await supabase.from('order_items').delete().eq('order_id', orderId)
      if (itemError) throw itemError

      const { error: orderError } = await supabase.from('orders').delete().eq('id', orderId)
      if (orderError) throw orderError

      toast.success('ลบประวัติออร์เดอร์เรียบร้อยแล้ว')
      fetchData(false)
    } catch (err) {
      console.error(err)
      toast.error('ไม่สามารถลบประวัติออร์เดอร์ได้')
    }
  }

  const openEditOrderModal = (order) => {
    // Map from order_items instead of order.items
    const itemsToEdit = (order.order_items || []).map(item => ({
      menu_id: item.menu_id,
      name: item.menus?.name || 'Unknown',
      price: item.menus?.price || 0,
      qty: item.qty,
      notes: item.notes || ''
    }))
    setEditOrderForm({
      id: order.id,
      table_id: order.table_id,
      total_price: order.total_price,
      status: order.status,
      items: itemsToEdit
    })
    setIsEditOrderModalOpen(true)
  }

  const handleEditOrderItemQty = (index, delta) => {
    const newForm = { ...editOrderForm }
    const item = newForm.items[index]
    const newQty = item.qty + delta
    if (newQty > 0) {
      item.qty = newQty
      newForm.total_price = newForm.items.reduce((sum, i) => sum + (i.price * i.qty), 0)
      setEditOrderForm(newForm)
    }
  }

  const handleDeleteEditOrderItem = (index) => {
    const newForm = { ...editOrderForm }
    newForm.items.splice(index, 1)
    newForm.total_price = newForm.items.reduce((sum, i) => sum + (i.price * i.qty), 0)
    setEditOrderForm(newForm)
  }

  const handleAddMenuToOrder = () => {
    if (!selectedAddMenuId) return
    const menu = menus.find(m => m.id === Number(selectedAddMenuId))
    if (!menu) return

    const newForm = { ...editOrderForm }
    newForm.items.push({
      menu_id: menu.id,
      name: menu.name,
      price: menu.price,
      qty: 1,
      notes: ''
    })
    newForm.total_price = newForm.items.reduce((sum, i) => sum + (i.price * i.qty), 0)
    setEditOrderForm(newForm)
    setSelectedAddMenuId('')
  }

  const handleSaveEditOrder = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        table_id: editOrderForm.table_id,
        total_price: editOrderForm.total_price,
        status: editOrderForm.status
      }
      const { error: orderError } = await supabase.from('orders').update(payload).eq('id', editOrderForm.id)
      if (orderError) throw orderError

      const { error: delError } = await supabase.from('order_items').delete().eq('order_id', editOrderForm.id)
      if (delError) throw delError

      if (editOrderForm.items.length > 0) {
        const itemsToInsert = editOrderForm.items.map(i => ({
          order_id: editOrderForm.id,
          menu_id: i.menu_id,
          qty: i.qty,
          notes: i.notes || '',
          item_status: 'completed'
        }))
        const { error: insError } = await supabase.from('order_items').insert(itemsToInsert)
        if (insError) throw insError
      }

      toast.success('แก้ไขออร์เดอร์เรียบร้อยแล้ว')
      setIsEditOrderModalOpen(false)
      fetchData(false)
    } catch (err) {
      console.error(err)
      toast.error('ไม่สามารถบันทึกการแก้ไขได้')
    }
  }

  // --- Menu Management Actions ---
  const handleSaveMenu = async (e) => {
    e.preventDefault()
    if (!menuForm.name || !menuForm.price) return toast.error('กรุณากรอกข้อมูลให้ครบถ้วน')

    setUploadingImage(true)
    try {
      let finalImageUrl = menuForm.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=600&auto=format&fit=crop'

      // Upload image if a new file is selected
      if (menuForm.imageFile) {
        const file = menuForm.imageFile
        const fileExt = file.name.split('.').pop()
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`

        const { error: uploadError } = await supabase.storage
          .from('menu-images')
          .upload(fileName, file)

        if (uploadError) {
          console.error('Upload error details:', uploadError)
          throw new Error('อัปโหลดรูปภาพล้มเหลว (คุณได้เปิด Public Bucket แล้วหรือยัง?)')
        }

        const { data: publicUrlData } = supabase.storage
          .from('menu-images')
          .getPublicUrl(fileName)
          
        finalImageUrl = publicUrlData.publicUrl
      }

      const payload = {
        name: menuForm.name,
        price: Number(menuForm.price),
        category: menuForm.category,
        description: menuForm.description,
        options: menuForm.options,
        image_url: finalImageUrl,
        is_sold_out: menuForm.is_sold_out
      }

      if (editingMenuId) {
        // Edit Mode
        const { error } = await supabase.from('menus').update(payload).eq('id', editingMenuId)
        if (error) throw error
        toast.success('แก้ไขเมนูเรียบร้อยแล้ว!')
      } else {
        // Add Mode
        const { error } = await supabase.from('menus').insert([payload])
        if (error) throw error
        toast.success('เพิ่มเมนูเรียบร้อยแล้ว!')
      }
      
      setIsMenuModalOpen(false)
      setEditingMenuId(null)
      setMenuForm({ name: '', price: '', category: 'อาหารจานเดียว', description: '', options: [], image_url: '', imageFile: null, is_sold_out: false })
      fetchMenus()
    } catch (err) {
      console.error(err)
      toast.error(err.message || 'ไม่สามารถบันทึกเมนูได้')
    } finally {
      setUploadingImage(false)
    }
  }

  const openEditModal = (menu) => {
    setEditingMenuId(menu.id)
    setMenuForm({
      name: menu.name,
      price: menu.price,
      category: menu.category,
      description: menu.description || '',
      options: menu.options || [],
      image_url: menu.image_url,
      imageFile: null,
      is_sold_out: menu.is_sold_out || false
    })
    setIsMenuModalOpen(true)
  }

  const openAddModal = () => {
    setEditingMenuId(null)
    setMenuForm({ name: '', price: '', category: 'อาหารจานเดียว', description: '', options: [], image_url: '', imageFile: null, is_sold_out: false })
    setIsMenuModalOpen(true)
  }

  const deleteMenu = async (id, name) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ที่จะลบเมนู "${name}"?`)) return
    try {
      const { error } = await supabase.from('menus').delete().eq('id', id)
      if (error) throw error
      toast.success('ลบเมนูเรียบร้อยแล้ว')
      fetchMenus()
    } catch (err) {
      console.error(err)
      toast.error('ไม่สามารถลบเมนูได้ (อาจมีออร์เดอร์ค้างอยู่)')
    }
  }

  const toggleMenuStatus = async (id, currentStatus) => {
    try {
      const { error } = await supabase.from('menus').update({ is_sold_out: !currentStatus }).eq('id', id)
      if (error) throw error
      toast.success(!currentStatus ? 'ปิดเมนู (สินค้าหมด) เรียบร้อยแล้ว' : 'เปิดเมนูเรียบร้อยแล้ว')
      fetchMenus()
    } catch (err) {
      console.error(err)
      toast.error('ไม่สามารถเปลี่ยนสถานะเมนูได้')
    }
  }

  // --- Analytics Calculation ---
  const analytics = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)
    const startOfYear = new Date(today.getFullYear(), 0, 1)

    let dailyRev = 0
    let monthlyRev = 0
    let yearlyRev = 0
    
    const hourlyCount = new Array(24).fill(0)
    const dayCount = new Array(7).fill(0) // 0 = Sunday

    historyOrders.forEach(order => {
      const orderDate = new Date(order.created_at)
      const price = Number(order.total_price)
      
      // Revenue
      if (orderDate >= today) dailyRev += price
      if (orderDate >= startOfMonth) monthlyRev += price
      if (orderDate >= startOfYear) yearlyRev += price

      // Peak times
      hourlyCount[orderDate.getHours()]++
      dayCount[orderDate.getDay()]++
    })

    const daysOfWeek = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์']
    
    const maxOrdersHour = hourlyCount.indexOf(Math.max(...hourlyCount))
    const peakTimeRange = Math.max(...hourlyCount) > 0 ? `${maxOrdersHour}:00 - ${maxOrdersHour + 1}:00 น.` : '-'
    
    const peakDayIndex = dayCount.indexOf(Math.max(...dayCount))
    const peakDay = Math.max(...dayCount) > 0 ? daysOfWeek[peakDayIndex] : '-'

    const chartData = []
    const topMenuMap = {}
    
    let datesToProcess = []
    if (startDate && endDate) {
      const start = startDate.toDate ? startDate.toDate() : new Date(startDate)
      const end = endDate.toDate ? endDate.toDate() : new Date(endDate)
      const minDate = start <= end ? start : end
      const maxDate = start <= end ? end : start
      for (let d = new Date(minDate); d <= maxDate; d.setDate(d.getDate() + 1)) {
        datesToProcess.push(new Date(d))
      }
    } else if (startDate) {
      datesToProcess.push(startDate.toDate ? startDate.toDate() : new Date(startDate))
    } else if (endDate) {
      datesToProcess.push(endDate.toDate ? endDate.toDate() : new Date(endDate))
    }
    
    if (datesToProcess.length > 0) {
      const sortedDates = datesToProcess.sort((a, b) => a - b)

      sortedDates.forEach(date => {
        const dStart = new Date(date)
        dStart.setHours(0,0,0,0)
        const dEnd = new Date(date)
        dEnd.setHours(23,59,59,999)
        
        const dateStr = `${dStart.getDate()}/${dStart.getMonth()+1}/${dStart.getFullYear().toString().slice(2)}`

        const dailyOrders = historyOrders
          .filter(o => new Date(o.created_at) >= dStart && new Date(o.created_at) <= dEnd)

        const dailyTotal = dailyOrders.reduce((sum, o) => sum + Number(o.total_price), 0)

        // Calculate top menus for the selected range
        dailyOrders.forEach(order => {
          if (order.order_items) {
            order.order_items.forEach(item => {
              const menuName = item.menus?.name || 'Unknown'
              if (!topMenuMap[menuName]) {
                topMenuMap[menuName] = { 
                  name: menuName, 
                  qty: 0, 
                  revenue: 0, 
                  image_url: menus.find(m => m.id === item.menu_id)?.image_url 
                }
              }
              topMenuMap[menuName].qty += item.qty
              topMenuMap[menuName].revenue += (item.menus?.price || 0) * item.qty
            })
          }
        })

        chartData.push({
          name: dateStr,
          sales: dailyTotal
        })
      })
    }

    const topSellingMenus = Object.values(topMenuMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)

    return { dailyRev, monthlyRev, yearlyRev, peakTimeRange, peakDay, chartData, topSellingMenus }
  }, [historyOrders, startDate, endDate, menus])

  return (
    <div className={`admin-layout ${printingTable ? 'is-printing-receipt' : ''}`}>
      {/* Mobile Header */}
      <div className="mobile-header glass-panel hidden-desktop">
        <button className="btn-icon" onClick={() => setIsMobileMenuOpen(true)}>
          <Menu size={20} />
        </button>
        <h2 className="text-gradient font-bold text-lg">Luxe Admin</h2>
        <button className="theme-toggle-btn" onClick={toggleTheme} title="เปลี่ยนธีม">
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div className="sidebar-overlay hidden-desktop" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      <aside className={`sidebar glass-panel flex flex-col ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header flex justify-between items-center">
          <h2 className="text-gradient font-bold text-xl">Luxe Admin</h2>
          <div className="flex gap-2">
            <button className="theme-toggle-btn hidden-mobile" onClick={toggleTheme} title="เปลี่ยนธีม">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button className="btn-icon hidden-desktop" onClick={() => setIsMobileMenuOpen(false)}>
              <X size={20} />
            </button>
          </div>
        </div>
        <nav className="sidebar-nav flex-1">
          <button className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => {setActiveTab('dashboard'); setIsMobileMenuOpen(false)}}>
            <LayoutDashboard size={20} /> แคชเชียร์ (กำลังทาน)
          </button>
          <button className={`nav-item ${activeTab === 'history' ? 'active' : ''}`} onClick={() => {setActiveTab('history'); setIsMobileMenuOpen(false)}}>
            <History size={20} /> ประวัติการขาย
          </button>
          <button className={`nav-item ${activeTab === 'menus' ? 'active' : ''}`} onClick={() => {setActiveTab('menus'); setIsMobileMenuOpen(false)}}>
            <UtensilsCrossed size={20} /> จัดการเมนู
          </button>
          <button className={`nav-item ${activeTab === 'tables' ? 'active' : ''}`} onClick={() => {setActiveTab('tables'); setIsMobileMenuOpen(false)}}>
            <QrCode size={20} /> สร้าง QR โต๊ะ
          </button>
          <button className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => {setActiveTab('analytics'); setIsMobileMenuOpen(false)}}>
            <TrendingUp size={20} /> ยอดขาย & สถิติ
          </button>
          
          <button className="nav-item text-danger" onClick={handleLogout} style={{ marginTop: '1rem', borderTop: '1px solid var(--border-color)', borderRadius: 0 }}>
            <LogOut size={20} /> ออกจากระบบ
          </button>
        </nav>
      </aside>

      <main className="admin-content">
        {loading && <div className="loader-container"><div className="loader"></div></div>}
        
        {/* TAB: DASHBOARD (CASHIER) */}
        {!loading && activeTab === 'dashboard' && (
          <div className="tab-content animate-fade-in">
            <header className="content-header mb-6">
              <h1>แคชเชียร์ - โต๊ะที่กำลังใช้งาน</h1>
              <p className="text-secondary mt-2">เมื่อลูกค้าทานเสร็จ กดปุ่ม "ชำระเงิน" เพื่อลบบิลออกจากฝั่งลูกค้าและบันทึกลงประวัติ</p>
            </header>

            <div className="grid grid-cols-auto gap-4">
              {activeTables.length === 0 ? (
                <div className="empty-state-small glass-panel w-full">ไม่มีโต๊ะที่กำลังใช้งาน</div>
              ) : (
                activeTables.map(table => (
                  <div key={table.table_id} className="admin-card glass-panel">
                    <div className="flex justify-between items-start mb-4 pb-4 border-b border-color-light">
                      <div>
                        <h3 className="font-bold text-xl mb-1">โต๊ะ {table.table_id}</h3>
                        <p className="text-secondary text-sm">เริ่มสั่งเมื่อ {new Date(table.created_at).toLocaleTimeString()}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="badge-outline text-accent font-bold text-xs">รอชำระเงิน</span>
                      </div>
                    </div>
                    
                    <div className="text-2xl font-bold mb-4 text-accent">ยอดรวมโต๊ะ: ฿{table.total_price}</div>
                    
                    <div className="max-h-64 overflow-y-auto pr-2 mb-4">
                      {table.orders.map(order => (
                        <div key={order.id} className="mb-4 bg-tertiary p-3 rounded-lg border border-color-light">
                          <div className="flex justify-between items-center mb-2 pb-2 border-b border-color-light">
                            <div className="font-bold text-sm">ออร์เดอร์: #{order.id} <span className="font-normal text-secondary">(฿{order.total_price})</span></div>
                            <div className="flex gap-2">
                              <button className="btn-icon" style={{width: 28, height: 28}} onClick={() => openEditOrderModal(order)} title="แก้ไขออร์เดอร์">
                                <Edit size={12} />
                              </button>
                              <button className="btn-icon text-danger" style={{width: 28, height: 28}} onClick={() => deleteOrderHistory(order.id)} title="ลบออร์เดอร์">
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                          <div className="order-items-list text-sm">
                            {order.order_items && order.order_items.map(item => (
                              <div key={item.id} className="flex justify-between items-start py-1">
                                <div className="flex-1">
                                  <span className="font-bold text-accent mr-2">{item.qty}x</span> 
                                  <span>{item.menus?.name || 'Unknown Item'}</span>
                                  {item.notes && <div className="text-xs text-secondary mt-1 ml-5">- {item.notes}</div>}
                                </div>
                                <div className="text-secondary font-medium whitespace-nowrap ml-2">฿{(item.menus?.price || 0) * item.qty}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    <div className="flex gap-2">
                      <button className="btn flex-1 flex justify-center items-center gap-2" style={{border: '1px solid var(--border-color)', color: '#000000', backgroundColor: '#ffffff'}} onClick={() => handlePrintReceipt(table)}>
                        <Printer size={18} /> พิมพ์บิล
                      </button>
                      <button className="btn btn-primary flex-1 flex justify-center items-center gap-2" 
                              onClick={() => openPaymentModal(table.orders.map(o => o.id), table.table_id, table.total_price)}>
                        <Receipt size={18} /> ชำระเงิน
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB: ANALYTICS */}
        {!loading && activeTab === 'analytics' && (
          <div className="tab-content animate-fade-in">
          <header className="content-header mb-6 flex justify-between items-center">
              <div>
                <h1>ยอดขาย &amp; สถิติ</h1>
                <p className="text-secondary mt-2">สรุปภาพรวมยอดขายและข้อมูลสถิติที่สำคัญของร้าน</p>
              </div>
              <button className="btn flex items-center gap-2" style={{border: '1px solid var(--border-color)'}} onClick={exportCSV}>
                <Download size={16} /> Export CSV
              </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="admin-card glass-panel flex flex-col items-center justify-center p-6">
                <p className="text-secondary mb-2">รายได้วันนี้</p>
                <h2 className="text-4xl font-bold text-success">฿{analytics.dailyRev.toLocaleString()}</h2>
              </div>
              <div className="admin-card glass-panel flex flex-col items-center justify-center p-6">
                <p className="text-secondary mb-2">รายได้เดือนนี้</p>
                <h2 className="text-4xl font-bold text-accent">฿{analytics.monthlyRev.toLocaleString()}</h2>
              </div>
              <div className="admin-card glass-panel flex flex-col items-center justify-center p-6">
                <p className="text-secondary mb-2">รายได้ปีนี้</p>
                <h2 className="text-4xl font-bold text-primary">฿{analytics.yearlyRev.toLocaleString()}</h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="admin-card glass-panel flex items-center p-6">
                <div className="bg-tertiary p-4 rounded-full mr-4 text-accent">
                  <TrendingUp size={32} />
                </div>
                <div>
                  <p className="text-secondary mb-1">ช่วงเวลาที่ขายดีที่สุด</p>
                  <h3 className="text-2xl font-bold">{analytics.peakTimeRange}</h3>
                </div>
              </div>
              <div className="admin-card glass-panel flex items-center p-6">
                <div className="bg-tertiary p-4 rounded-full mr-4 text-primary">
                  <LayoutDashboard size={32} />
                </div>
                <div>
                  <p className="text-secondary mb-1">วันที่ขายดีที่สุด</p>
                  <h3 className="text-2xl font-bold">{analytics.peakDay}</h3>
                </div>
              </div>
            </div>

            <div className="admin-card glass-panel p-6 mt-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <h3 className="font-bold text-xl">กราฟยอดขาย</h3>
                <div className="flex flex-col md:flex-row items-center gap-2">
                  <span className="text-secondary whitespace-nowrap font-bold">เริ่มต้น:</span>
                  <DatePicker 
                    value={startDate}
                    onChange={setStartDate}
                    format="DD/MM/YYYY"
                    inputClass="admin-input py-1 px-3 text-sm bg-tertiary font-bold text-center w-full min-w-[120px]"
                    placeholder="วันที่เริ่มต้น"
                  />
                  <span className="text-secondary whitespace-nowrap font-bold hidden md:inline">-</span>
                  <span className="text-secondary whitespace-nowrap font-bold md:hidden">สิ้นสุด:</span>
                  <DatePicker 
                    value={endDate}
                    onChange={setEndDate}
                    format="DD/MM/YYYY"
                    inputClass="admin-input py-1 px-3 text-sm bg-tertiary font-bold text-center w-full min-w-[120px]"
                    placeholder="วันที่สิ้นสุด"
                  />
                </div>
              </div>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={analytics.chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" stroke="var(--text-secondary)" />
                    <YAxis stroke="var(--text-secondary)" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'var(--bg-glass)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                      itemStyle={{ color: 'var(--accent-color)', fontWeight: 'bold' }}
                    />
                    <Bar dataKey="sales" name="ยอดขาย (บาท)" fill="var(--accent-color)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* TOP SELLING MENUS */}
            <div className="admin-card glass-panel p-6 mt-6">
              <h3 className="font-bold text-xl mb-4">5 อันดับเมนูขายดีที่สุด (ในช่วงเวลาที่เลือก)</h3>
              {analytics.topSellingMenus && analytics.topSellingMenus.length > 0 ? (
                <div className="table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>อันดับ</th>
                        <th>รูปภาพ</th>
                        <th>ชื่อเมนู</th>
                        <th>จำนวนที่ขายได้</th>
                        <th>ยอดขายรวม</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.topSellingMenus.map((menu, idx) => (
                        <tr key={idx}>
                          <td className="font-bold text-accent">#{idx + 1}</td>
                          <td>
                            {menu.image_url ? (
                              <div className="menu-thumbnail" style={{ backgroundImage: `url(${menu.image_url})` }}></div>
                            ) : (
                              <div className="menu-thumbnail bg-tertiary flex items-center justify-center">?</div>
                            )}
                          </td>
                          <td className="font-bold">{menu.name}</td>
                          <td className="font-bold text-primary">{menu.qty} จาน</td>
                          <td className="text-success font-bold">฿{menu.revenue.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-secondary py-6">ไม่มีข้อมูลการขายในช่วงเวลานี้</div>
              )}
            </div>
          </div>
        )}

        {/* TAB: HISTORY */}
        {!loading && activeTab === 'history' && (
          <div className="tab-content animate-fade-in">
            <header className="content-header mb-6">
              <h1>ประวัติการขาย (ชำระเงินแล้ว)</h1>
            </header>
            <div className="table-container glass-panel">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ออร์เดอร์ ID</th>
                    <th>โต๊ะ</th>
                    <th>ยอดรวม</th>
                    <th>ชำระเงิน</th>
                    <th>เวลาที่สั่ง</th>
                    <th>สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {historyOrders.map(order => (
                    <tr key={order.id}>
                      <td className="text-secondary">#{order.id}</td>
                      <td className="font-bold">โต๊ะ {order.table_id}</td>
                      <td className="text-success font-bold">฿{order.total_price}</td>
                      <td>
                        {order.payment_method === 'cash' ? (
                          <span className="text-primary font-bold">เงินสด</span>
                        ) : order.payment_method === 'qr' ? (
                          <span className="text-accent font-bold">พร้อมเพย์</span>
                        ) : (
                          <span className="text-secondary">-</span>
                        )}
                      </td>
                      <td>{new Date(order.created_at).toLocaleString()}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="badge-outline bg-success-light text-success">จ่ายแล้ว</span>
                          <button className="btn-icon" onClick={() => openEditOrderModal(order)} title="แก้ไขออร์เดอร์"><Edit size={16} /></button>
                          <button className="btn-icon text-danger" onClick={() => deleteOrderHistory(order.id)} title="ลบออร์เดอร์"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {historyOrders.length === 0 && (
                    <tr><td colSpan="6" className="text-center py-10 text-secondary">ยังไม่มีประวัติการขาย</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: MENUS */}
        {!loading && activeTab === 'menus' && (
          <div className="tab-content animate-fade-in">
            <header className="content-header flex justify-between items-center mb-6">
              <h1>จัดการเมนูอาหาร</h1>
              <button className="btn btn-primary flex gap-2 items-center" onClick={openAddModal}>
                <Plus size={18} /> เพิ่มเมนูใหม่
              </button>
            </header>

            <div className="table-container glass-panel">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>รูปภาพ</th>
                    <th>ชื่อเมนู</th>
                    <th>หมวดหมู่</th>
                    <th>ราคา</th>
                    <th>จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {menus.map(menu => (
                    <tr key={menu.id}>
                      <td className="text-secondary">#{menu.id}</td>
                      <td>
                        <div className="menu-thumbnail" style={{ backgroundImage: `url(${menu.image_url})` }}></div>
                      </td>
                      <td className="font-bold">
                        {menu.name}
                        {menu.is_sold_out && <span className="ml-2 badge bg-danger text-white text-xs px-2 py-1 rounded">หมด</span>}
                      </td>
                      <td><span className="badge-outline">{menu.category}</span></td>
                      <td>฿{menu.price}</td>
                      <td>
                        <div className="action-buttons flex gap-2">
                          <button 
                            className={`btn-icon ${menu.is_sold_out ? 'text-success' : 'text-warning'}`} 
                            onClick={() => toggleMenuStatus(menu.id, menu.is_sold_out)} 
                            title={menu.is_sold_out ? "เปิดขายเมนูนี้" : "ปิดเมนู (สินค้าหมด)"}
                          >
                            {menu.is_sold_out ? <Check size={16} /> : <Ban size={16} />}
                          </button>
                          <button className="btn-icon" onClick={() => openEditModal(menu)} title="แก้ไขเมนู">
                            <Edit size={16} />
                          </button>
                          <button className="btn-icon text-danger" onClick={() => deleteMenu(menu.id, menu.name)} title="ลบเมนู">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: TABLES & QR */}
        {!loading && activeTab === 'tables' && (
          <div className="tab-content animate-fade-in flex flex-col items-center">
            <header className="content-header mb-6 w-full text-center">
              <h1>สร้าง QR Code สำหรับสแกนที่โต๊ะ</h1>
              <p className="text-secondary mt-2">พิมพ์ QR Code นี้ไปวางที่โต๊ะ ลูกค้าสแกนปุ๊บ สั่งอาหารได้ปั๊บ</p>
            </header>

            <div className="qr-generator-card glass-panel flex flex-col items-center">
              <div className="input-group w-full mb-6">
                <label className="block mb-2 font-bold text-secondary">ระบุหมายเลขโต๊ะ (Table Number)</label>
                <input 
                  type="text" 
                  className="admin-input" 
                  value={qrTableNumber} 
                  onChange={(e) => setQrTableNumber(e.target.value)}
                  placeholder="เช่น 1, 2, VIP1"
                />
              </div>

              <div className="qr-display-area bg-white p-6 mb-6">
                <QRCodeSVG 
                  value={`${window.location.origin}/menu?table=${qrTableNumber}`} 
                  size={200}
                  level="H"
                  includeMargin={true}
                />
              </div>
              
              <div className="text-center mb-6">
                <p className="font-bold text-xl mb-2">สแกนเพื่อสั่งอาหาร โต๊ะ {qrTableNumber}</p>
                <p className="text-sm text-secondary break-all">{window.location.origin}/menu?table={qrTableNumber}</p>
              </div>

              <button className="btn btn-primary w-full flex justify-center items-center gap-2" onClick={() => window.print()}>
                <QrCode size={18} /> สั่งพิมพ์ QR Code
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Menu Modal */}
      {isMenuModalOpen && (
        <div className="modal-overlay" onClick={() => setIsMenuModalOpen(false)}>
          <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-6 border-b border-color-light pb-4">
              {editingMenuId ? 'แก้ไขเมนู' : 'เพิ่มเมนูใหม่'}
            </h2>
            <form onSubmit={handleSaveMenu}>
              <div className="input-group mb-4">
                <label>ชื่อเมนูอาหาร</label>
                <input type="text" className="admin-input" required 
                  value={menuForm.name} onChange={e => setMenuForm({...menuForm, name: e.target.value})} />
              </div>
              <div className="input-group mb-4">
                <label>ราคา (บาท)</label>
                <input type="number" className="admin-input" required 
                  value={menuForm.price} onChange={e => setMenuForm({...menuForm, price: e.target.value})} />
              </div>
              <div className="input-group mb-4">
                <label>หมวดหมู่</label>
                <select className="admin-input" value={menuForm.category} onChange={e => setMenuForm({...menuForm, category: e.target.value})}>
                  <option value="อาหารจานเดียว">อาหารจานเดียว</option>
                  <option value="กับข้าว">กับข้าว</option>
                  <option value="ทานเล่น">ทานเล่น</option>
                  <option value="เส้น">เส้น</option>
                  <option value="เครื่องดื่ม">เครื่องดื่ม</option>
                  <option value="ของหวาน">ของหวาน</option>
                </select>
              </div>
              <div className="input-group mb-4">
                <label>รายละเอียดเมนู (ไม่บังคับ)</label>
                <textarea className="admin-input" rows="2" 
                  value={menuForm.description} onChange={e => setMenuForm({...menuForm, description: e.target.value})}
                  placeholder="เช่น ส่วนผสม, คำเตือนภูมิแพ้" />
              </div>
              <div className="input-group mb-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="mb-0">ตัวเลือกเสริม (Options)</label>
                  <button type="button" className="btn-icon bg-secondary" onClick={addOptionGroup} title="เพิ่มกลุ่มตัวเลือก" style={{padding: '4px'}}>
                    <Plus size={16} />
                  </button>
                </div>
                {menuForm.options.map((group, gIndex) => (
                  <div key={gIndex} className="glass-panel p-3 mb-3 border border-color">
                    <div className="flex justify-between items-center mb-3">
                      <input 
                        type="text" 
                        className="admin-input flex-1 mr-2" 
                        placeholder="ชื่อกลุ่ม (เช่น เนื้อสัตว์, ความหวาน)" 
                        value={group.name} 
                        onChange={(e) => updateOptionGroupName(gIndex, e.target.value)}
                        required
                      />
                      <button type="button" className="text-danger" onClick={() => removeOptionGroup(gIndex)}><Trash2 size={18} /></button>
                    </div>
                    {group.choices.map((choice, cIndex) => (
                      <div key={cIndex} className="flex gap-2 mb-2">
                        <input 
                          type="text" 
                          className="admin-input" 
                          style={{flex: 2}}
                          placeholder="ชื่อตัวเลือก (เช่น ไก่)" 
                          value={choice.name} 
                          onChange={(e) => updateChoice(gIndex, cIndex, 'name', e.target.value)}
                          required
                        />
                        <input 
                          type="number" 
                          className="admin-input flex-1" 
                          placeholder="บวกเพิ่ม (฿)" 
                          value={choice.price} 
                          onChange={(e) => updateChoice(gIndex, cIndex, 'price', e.target.value === '' ? '' : Number(e.target.value))}
                          min="0"
                        />
                        <button type="button" className="text-danger p-2" onClick={() => removeChoice(gIndex, cIndex)}><Minus size={16} /></button>
                      </div>
                    ))}
                    <button type="button" className="text-accent text-sm flex items-center gap-1 mt-2 font-bold" onClick={() => addChoice(gIndex)}>
                      <Plus size={14} /> เพิ่มตัวเลือกย่อย
                    </button>
                  </div>
                ))}
                {menuForm.options.length === 0 && <p className="text-xs text-secondary mt-1">ไม่มีตัวเลือกเสริม (ลูกค้าไม่ต้องเลือกอะไรเพิ่มเติม)</p>}
              </div>
              <div className="input-group mb-6">
                <label>รูปภาพเมนูอาหาร</label>
                
                {/* Image Preview */}
                {(menuForm.image_url || menuForm.imageFile) && (
                  <div className="mb-2">
                    <img 
                      src={menuForm.imageFile ? URL.createObjectURL(menuForm.imageFile) : menuForm.image_url} 
                      alt="Preview" 
                      style={{width: '100px', height: '100px', objectFit: 'cover', border: '1px solid var(--border-color)'}} 
                    />
                  </div>
                )}
                
                <input 
                  type="file" 
                  className="admin-input" 
                  accept="image/*"
                  onChange={e => setMenuForm({...menuForm, imageFile: e.target.files[0]})} 
                />
                <p className="text-xs text-secondary mt-1">อัปโหลดรูปภาพใหม่ (ถ้าไม่เลือกจะใช้รูปเดิม)</p>
              </div>
              <div className="flex gap-4">
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setIsMenuModalOpen(false)} disabled={uploadingImage}>ยกเลิก</button>
                <button type="submit" className="btn btn-primary flex-1 flex justify-center items-center gap-2" disabled={uploadingImage}>
                  {uploadingImage ? <div className="loader-small"></div> : 'บันทึกเมนู'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {isEditOrderModalOpen && editOrderForm && (
        <div className="modal-overlay" onClick={() => setIsEditOrderModalOpen(false)}>
          <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-6 border-b border-color-light pb-4">
              แก้ไขออร์เดอร์ #{editOrderForm.id}
            </h2>
            <form onSubmit={handleSaveEditOrder}>
              <div className="flex gap-4 mb-4">
                <div className="input-group flex-1">
                  <label>หมายเลขโต๊ะ</label>
                  <input type="text" className="admin-input" required 
                    value={editOrderForm.table_id} onChange={e => setEditOrderForm({...editOrderForm, table_id: e.target.value})} />
                </div>
                <div className="input-group flex-1">
                  <label>สถานะ</label>
                  <select className="admin-input" value={editOrderForm.status} onChange={e => setEditOrderForm({...editOrderForm, status: e.target.value})}>
                    <option value="pending">กำลังทาน (pending)</option>
                    <option value="paid">จ่ายแล้ว (paid)</option>
                    <option value="cancelled">ยกเลิก (cancelled)</option>
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <div className="flex justify-between items-end mb-2">
                  <label className="font-bold text-secondary">รายการอาหาร</label>
                  <div className="flex gap-2">
                    <select className="admin-input py-1 px-2 text-sm" style={{width: '200px'}}
                      value={selectedAddMenuId} onChange={e => setSelectedAddMenuId(e.target.value)}>
                      <option value="">-- เลือกเมนูเพิ่ม --</option>
                      {menus.map(m => <option key={m.id} value={m.id}>{m.name} (฿{m.price})</option>)}
                    </select>
                    <button type="button" className="btn btn-primary py-1 px-3 text-sm flex items-center gap-1" onClick={handleAddMenuToOrder}>
                      <Plus size={14} /> เพิ่ม
                    </button>
                  </div>
                </div>
                <div className="glass-panel p-3 border border-color-light max-h-60 overflow-y-auto">
                  {editOrderForm.items.length === 0 ? (
                    <div className="text-secondary text-center py-4">ไม่มีรายการอาหาร</div>
                  ) : (
                    editOrderForm.items.map((item, index) => (
                      <div key={index} className="flex justify-between items-center py-2 border-b border-color-light last:border-0">
                        <div className="flex-1">
                          <div className="font-bold">{item.name}</div>
                          {item.notes && <div className="text-xs text-secondary">- {item.notes}</div>}
                          <div className="text-accent text-sm">฿{item.price} / จาน</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1 bg-tertiary p-1 border border-color-light">
                            <button type="button" className="p-1 text-secondary hover:text-primary" onClick={() => handleEditOrderItemQty(index, -1)}><Minus size={14} /></button>
                            <span className="w-6 text-center font-bold text-sm">{item.qty}</span>
                            <button type="button" className="p-1 text-secondary hover:text-primary" onClick={() => handleEditOrderItemQty(index, 1)}><Plus size={14} /></button>
                          </div>
                          <button type="button" className="text-danger p-1" onClick={() => handleDeleteEditOrderItem(index)} title="ลบรายการนี้"><Trash2 size={16} /></button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="input-group mb-6">
                <label>ยอดรวมทั้งหมด (บาท)</label>
                <input type="number" className="admin-input font-bold text-xl text-success" required 
                  value={editOrderForm.total_price} onChange={e => setEditOrderForm({...editOrderForm, total_price: Number(e.target.value)})} />
                <p className="text-xs text-secondary mt-1">*คำนวณอัตโนมัติเมื่อแก้รายการ แต่คุณสามารถแก้ไขตัวเลขเองได้</p>
              </div>

              <div className="flex gap-4">
                <button type="button" className="btn btn-secondary flex-1" onClick={() => setIsEditOrderModalOpen(false)}>ยกเลิก</button>
                <button type="submit" className="btn btn-primary flex-1">บันทึกการแก้ไข</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Method Modal */}
      {paymentModal && (
        <div className="modal-overlay" onClick={() => setPaymentModal(null)}>
          <div className="modal-content glass-panel animate-fade-in" onClick={e => e.stopPropagation()} style={{maxWidth: 400}}>
            <div className="modal-header flex justify-between items-center mb-6">
              <h2 className="font-bold text-xl">เลือกช่องทางชำระเงิน</h2>
              <button className="btn-icon" onClick={() => setPaymentModal(null)}><X size={20}/></button>
            </div>
            <p className="text-secondary mb-4">โต๊ะ {paymentModal.tableId} — ยอดรวม <span className="font-bold text-accent text-xl">฿{Number(paymentModal.total).toLocaleString()}</span></p>
            <div className="flex flex-col gap-3 mb-6">
              <button
                className={`btn flex items-center gap-3 p-4 ${paymentMethod === 'cash' ? 'btn-primary' : ''}`}
                style={paymentMethod !== 'cash' ? {border: '1px solid var(--border-color)'} : {}}
                onClick={() => setPaymentMethod('cash')}
              >
                <Banknote size={24}/> <span className="font-bold">เงินสด</span>
                {paymentMethod === 'cash' && <CheckCircle size={18} className="ml-auto"/>}
              </button>
              <button
                className={`btn flex items-center gap-3 p-4 ${paymentMethod === 'qr' ? 'btn-primary' : ''}`}
                style={paymentMethod !== 'qr' ? {border: '1px solid var(--border-color)'} : {}}
                onClick={() => setPaymentMethod('qr')}
              >
                <Smartphone size={24}/> <span className="font-bold">QR พร้อมเพย์</span>
                {paymentMethod === 'qr' && <CheckCircle size={18} className="ml-auto"/>}
              </button>
            </div>
            <button className="btn btn-primary w-full flex justify-center items-center gap-2 p-4" onClick={confirmPayment}>
              <Receipt size={20}/> ยืนยันชำระเงิน
            </button>
          </div>
        </div>
      )}

      {/* Print Receipt Area */}
      {printingTable && (
        <div className="print-receipt">
          <h2>LUXE RESTAURANT</h2>
          <h3>ใบแจ้งหนี้ / บิลเรียกเก็บเงิน</h3>
          <div className="print-receipt-divider"></div>
          <div className="print-receipt-item">
            <span>โต๊ะ:</span>
            <span>{printingTable.table_id}</span>
          </div>
          <div className="print-receipt-item">
            <span>เวลา:</span>
            <span>{new Date().toLocaleString()}</span>
          </div>
          <div className="print-receipt-divider"></div>
          {printingTable.orders.map(order => 
            order.order_items && order.order_items.map(item => (
              <div key={item.id} className="print-receipt-item">
                <span>{item.qty}x {item.menus?.name || 'Unknown Item'}</span>
                <span>฿{(item.menus?.price || 0) * item.qty}</span>
              </div>
            ))
          )}
          <div className="print-receipt-divider"></div>
          <div className="print-receipt-total">
            ยอดรวมทั้งสิ้น: ฿{printingTable.total_price.toLocaleString()}
          </div>
          <div className="print-receipt-divider"></div>
          <div style={{textAlign: 'center', marginTop: '10px'}}>
            ขอบคุณที่ใช้บริการครับ/ค่ะ
          </div>
        </div>
      )}
    </div>
  )
}
