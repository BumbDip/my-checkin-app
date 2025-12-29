import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// LOOK HERE: The word 'export' MUST be at the start of this line
export const supabase = createClient(supabaseUrl, supabaseAnonKey)