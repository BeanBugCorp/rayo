import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Cliente con la secret key: bypassa RLS. SOLO se importa desde
// route handlers (app/api/**/route.ts), nunca desde componentes 'use client'.
// El paquete `server-only` hace que el build falle si algo del lado
// del cliente intenta importar este archivo.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY!

export const supabaseAdmin = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { persistSession: false },
})
