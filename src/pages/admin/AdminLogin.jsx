import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
import { Lock } from 'lucide-react'

export default function AdminLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        toast.error(error.message)
      } else if (data.session) {
        toast.success('เข้าสู่ระบบสำเร็จ!')
        // After successful login, redirect to admin dashboard
        navigate('/admin/dashboard')
      }
    } catch (err) {
      toast.error('เกิดข้อผิดพลาดในการเข้าสู่ระบบ')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container flex items-center justify-center" style={{ minHeight: '100vh' }}>
      <div className="glass-panel p-6 w-full animate-fade-in" style={{ maxWidth: '400px', padding: '2rem' }}>
        <div className="flex flex-col items-center mb-6">
          <div className="bg-primary flex items-center justify-center mb-4" style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: 'var(--accent-primary)', color: 'white' }}>
            <Lock size={30} />
          </div>
          <h2 className="text-2xl font-bold">Admin Login</h2>
          <p className="text-secondary mt-2">เข้าสู่ระบบจัดการร้านค้า</p>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="font-bold">Email</label>
            <input
              id="email"
              type="email"
              required
              className="input-field"
              placeholder="admin@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="password" className="font-bold">Password</label>
            <input
              id="password"
              type="password"
              required
              className="input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary w-full mt-4" 
            disabled={loading}
          >
            {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  )
}
