import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { requireTournamentAdmin, AdminAuthError } from '@/lib/admin-auth'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  const { id: tournamentId, matchId } = await params
  const body = await request.json().catch(() => null)
  const live = Boolean(body?.live)

  try {
    await requireTournamentAdmin(tournamentId, body?.adminToken)

    const { data: match, error: matchError } = await supabaseAdmin
      .from('matches')
      .select('id, tournament_id, status')
      .eq('id', matchId)
      .single()

    if (matchError || !match) {
      return NextResponse.json({ error: 'Partido no encontrado' }, { status: 404 })
    }
    if (match.tournament_id !== tournamentId) {
      return NextResponse.json({ error: 'Partido no pertenece a este torneo' }, { status: 400 })
    }
    if (match.status === 'done') {
      return NextResponse.json({ error: 'Este partido ya terminó' }, { status: 400 })
    }

    const { error: updateError } = await supabaseAdmin
      .from('matches')
      .update({ status: live ? 'playing' : 'pending' })
      .eq('id', matchId)
    if (updateError) throw updateError

    return NextResponse.json({ ok: true })
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('Error actualizando spotlight:', err)
    return NextResponse.json({ error: 'No se pudo actualizar' }, { status: 500 })
  }
}
