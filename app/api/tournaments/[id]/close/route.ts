import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { requireTournamentAdmin, AdminAuthError } from '@/lib/admin-auth'
import { buildRound1, nextPowerOfTwo, shuffle } from '@/lib/bracket'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: tournamentId } = await params
  const body = await request.json().catch(() => null)

  try {
    const tournament = await requireTournamentAdmin(tournamentId, body?.adminToken)

    if (tournament.status !== 'registration') {
      return NextResponse.json({ error: 'Las inscripciones ya están cerradas' }, { status: 400 })
    }

    const { data: teams, error: teamsError } = await supabaseAdmin
      .from('teams')
      .select('id')
      .eq('tournament_id', tournamentId)

    if (teamsError) throw teamsError
    if (!teams || teams.length < 2) {
      return NextResponse.json({ error: 'Se necesitan al menos 2 equipos' }, { status: 400 })
    }

    const teamIds = shuffle(teams.map((t) => t.id))
    const bracketSize = nextPowerOfTwo(teamIds.length)
    const totalRounds = Math.log2(bracketSize)
    const round1 = buildRound1(teamIds)

    // 1) Insertar todos los partidos de todas las rondas (sin next_match_id todavia)
    const rowsToInsert: {
      tournament_id: string
      round: number
      slot: number
      team_a_id: string | null
      team_b_id: string | null
      status: string
      is_bye: boolean
      winner_team_id: string | null
    }[] = []

    for (const pair of round1) {
      rowsToInsert.push({
        tournament_id: tournamentId,
        round: 1,
        slot: pair.slot,
        team_a_id: pair.teamAId,
        team_b_id: pair.teamBId,
        status: pair.isBye ? 'done' : 'pending',
        is_bye: pair.isBye,
        winner_team_id: pair.isBye ? pair.teamAId : null,
      })
    }

    for (let round = 2; round <= totalRounds; round++) {
      const matchesInRound = bracketSize / Math.pow(2, round)
      for (let slot = 0; slot < matchesInRound; slot++) {
        rowsToInsert.push({
          tournament_id: tournamentId,
          round,
          slot,
          team_a_id: null,
          team_b_id: null,
          status: 'pending',
          is_bye: false,
          winner_team_id: null,
        })
      }
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('matches')
      .insert(rowsToInsert)
      .select('id, round, slot, is_bye, winner_team_id')

    if (insertError) throw insertError

    const byKey = new Map(inserted!.map((m) => [`${m.round}-${m.slot}`, m]))

    // 2) Conectar next_match_id / next_slot, y para los byes, precargar
    //    el equipo directamente en el partido de la ronda siguiente.
    for (let round = 1; round < totalRounds; round++) {
      const matchesInRound = bracketSize / Math.pow(2, round)
      for (let slot = 0; slot < matchesInRound; slot++) {
        const current = byKey.get(`${round}-${slot}`)!
        const nextRound = round + 1
        const nextSlot = Math.floor(slot / 2)
        const nextField = slot % 2 === 0 ? 'team_a_id' : 'team_b_id'
        const next = byKey.get(`${nextRound}-${nextSlot}`)!

        const patch: Record<string, unknown> = { next_match_id: next.id, next_slot: slot % 2 === 0 ? 'a' : 'b' }
        const { error: patchError } = await supabaseAdmin.from('matches').update(patch).eq('id', current.id)
        if (patchError) throw patchError

        if (current.is_bye && current.winner_team_id) {
          const { error: advanceError } = await supabaseAdmin
            .from('matches')
            .update({ [nextField]: current.winner_team_id })
            .eq('id', next.id)
          if (advanceError) throw advanceError
        }
      }
    }

    const { error: statusError } = await supabaseAdmin
      .from('tournaments')
      .update({ status: 'in_progress' })
      .eq('id', tournamentId)
    if (statusError) throw statusError

    return NextResponse.json({ ok: true, totalRounds })
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('Error cerrando inscripciones:', err)
    return NextResponse.json({ error: 'No se pudo generar el bracket' }, { status: 500 })
  }
}
