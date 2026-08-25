import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { requireTournamentAdmin, AdminAuthError } from '@/lib/admin-auth'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  const { id: tournamentId, matchId } = await params
  const body = await request.json().catch(() => null)

  const scoreA = Number(body?.scoreA)
  const scoreB = Number(body?.scoreB)

  try {
    await requireTournamentAdmin(tournamentId, body?.adminToken)

    if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB) || scoreA === scoreB) {
      return NextResponse.json({ error: 'Puntajes inválidos (no puede haber empate)' }, { status: 400 })
    }

    const { data: match, error: matchError } = await supabaseAdmin
      .from('matches')
      .select('id, tournament_id, team_a_id, team_b_id, status, next_match_id, next_slot')
      .eq('id', matchId)
      .single()

    if (matchError || !match) {
      return NextResponse.json({ error: 'Partido no encontrado' }, { status: 404 })
    }
    if (match.tournament_id !== tournamentId) {
      return NextResponse.json({ error: 'Partido no pertenece a este torneo' }, { status: 400 })
    }
    if (match.status === 'done') {
      return NextResponse.json({ error: 'Este partido ya tiene resultado' }, { status: 400 })
    }
    if (!match.team_a_id || !match.team_b_id) {
      return NextResponse.json({ error: 'Faltan equipos por definir en este partido' }, { status: 400 })
    }

    const winnerTeamId = scoreA > scoreB ? match.team_a_id : match.team_b_id

    const { error: updateError } = await supabaseAdmin
      .from('matches')
      .update({ score_a: scoreA, score_b: scoreB, winner_team_id: winnerTeamId, status: 'done' })
      .eq('id', matchId)
    if (updateError) throw updateError

    if (match.next_match_id) {
      const field = match.next_slot === 'a' ? 'team_a_id' : 'team_b_id'
      const { error: advanceError } = await supabaseAdmin
        .from('matches')
        .update({ [field]: winnerTeamId })
        .eq('id', match.next_match_id)
      if (advanceError) throw advanceError
    } else {
      const { error: championError } = await supabaseAdmin
        .from('tournaments')
        .update({ champion_team_id: winnerTeamId, status: 'finished' })
        .eq('id', tournamentId)
      if (championError) throw championError
    }

    return NextResponse.json({ ok: true, winnerTeamId })
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('Error guardando resultado:', err)
    return NextResponse.json({ error: 'No se pudo guardar el resultado' }, { status: 500 })
  }
}
