import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''

  if (!name) {
    return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 })
  }

  const { data, error } = await supabaseAdmin
    .from('tournaments')
    .insert([{ name }])
    .select('id, admin_token')
    .single()

  if (error) {
    console.error('Error creando torneo:', error)
    return NextResponse.json({ error: 'No se pudo crear el torneo' }, { status: 500 })
  }

  return NextResponse.json({
    id: data.id,
    adminToken: data.admin_token,
  })
}
