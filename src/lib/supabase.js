import { createClient } from '@supabase/supabase-js'

// You must configure these environment variables in a .env file
// Example .env:
// VITE_SUPABASE_URL=your_supabase_url
// VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ahtnzuaboikosnevpnsp.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_v7L5Mk6tInihxW3uGcIzaQ_alFHF4sp'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
