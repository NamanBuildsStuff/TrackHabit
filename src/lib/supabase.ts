import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://bhwdebmokgprgreilbxr.supabase.co'

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_2UA8HIB2r2Lmf6y7QHYmAQ_cxb_xP7Z'

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '1058474554896-9k2nt6i40f7lngdn77hqro7eips8gui4.apps.googleusercontent.com'

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
