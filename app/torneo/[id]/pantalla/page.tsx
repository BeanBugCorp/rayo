'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

type Tournament = { id: string; name: string; status: string; champion_team_id: string | null }
type Team = { id: string; name: string | null; photo_path: string | null }
type Player = { id: string; team_id: string; name: string; slot: number }
type Match = {
  id: string
  round: number
  slot: number
  team_a_id: string | null
  team_b_id: string | null
  status: string
  is_bye: boolean
  winner_team_id: string | null
  score_a: number | null
  score_b: number | null
}

export default function PantallaPage() {
  const { id } = useParams<{ id: string }>()

  const [tournament, setTournament] = useState<Tournament | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [players, setPlayers] = useState<Player[]>([])
  const [matches, setMatches] = useState<Match[]>([])

  const loadTournament = useCallback(async () => {
    const { data } = await supabase.from('tournaments').select('id, name, status, champion_team_id').eq('id', id).single()
    if (data) setTournament(data)
  }, [id])

  const loadTeams = useCallback(async () => {
    const { data: teamsData } = await supabase.from('teams').select('id, name, photo_path').eq('tournament_id', id)
    setTeams(teamsData ?? [])
    const teamIds = (teamsData ?? []).map((t) => t.id)
    if (teamIds.length > 0) {
      const { data: playersData } = await supabase.from('players').select('id, team_id, name, slot').in('team_id', teamIds)
      setPlayers(playersData ?? [])
    }
  }, [id])

  const loadMatches = useCallback(async () => {
    const { data } = await supabase
      .from('matches')
      .select('id, round, slot, team_a_id, team_b_id, status, is_bye, winner_team_id, score_a, score_b')
      .eq('tournament_id', id)
      .order('round', { ascending: true })
      .order('slot', { ascending: true })
    setMatches(data ?? [])
  }, [id])

  useEffect(() => {
    loadTournament()
    loadTeams()
    loadMatches()

    const channel = supabase
      .channel(`pantalla-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments', filter: `id=eq.${id}` }, loadTournament)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams', filter: `tournament_id=eq.${id}` }, loadTeams)
      // players no tiene tournament_id (solo team_id), asi que no se puede filtrar
      // por torneo a nivel de Realtime; escuchamos todos los cambios y re-cargamos.
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, loadTeams)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `tournament_id=eq.${id}` }, loadMatches)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [id, loadTournament, loadTeams, loadMatches])

  const teamName = (teamId: string | null) => {
    if (!teamId) return null
    const team = teams.find((t) => t.id === teamId)
    if (!team) return '???'
    if (team.name) return team.name
    const ps = players.filter((p) => p.team_id === teamId).sort((a, b) => a.slot - b.slot)
    return ps.map((p) => p.name).join(' / ') || 'Equipo'
  }

  const photoUrl = (path: string | null) => {
    if (!path) return null
    return supabase.storage.from('team-photos').getPublicUrl(path).data.publicUrl
  }

  if (!tournament) return null

  const liveMatches = matches.filter((m) => m.status === 'playing')
  const rounds = Array.from(new Set(matches.map((m) => m.round))).sort((a, b) => a - b)

  if (tournament.status === 'finished' && tournament.champion_team_id) {
    const champion = teams.find((t) => t.id === tournament.champion_team_id)
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 text-center gap-6">
        <p className="font-title text-lg" style={{ color: 'var(--cyan)' }}>🏆 campeón de</p>
        <h1 className="font-title text-3xl glow-pink" style={{ color: 'var(--pink)' }}>{tournament.name}</h1>
        {champion && photoUrl(champion.photo_path) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl(champion.photo_path)!}
            alt=""
            className="w-64 h-64 object-cover rounded-lg border-4 box-glow-pink"
            style={{ borderColor: 'var(--pink)' }}
          />
        )}
        <p className="font-title text-4xl glow-pink" style={{ color: 'var(--pink)' }}>{teamName(tournament.champion_team_id)}</p>
      </main>
    )
  }

  if (tournament.status === 'registration') {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10 text-center gap-8">
        <h1 className="font-title text-3xl glow-pink" style={{ color: 'var(--pink)' }}>{tournament.name}</h1>
        <p className="font-title text-sm cursor-blink" style={{ color: 'var(--cyan)' }}>esperando jugadores</p>
        <div className="flex flex-wrap gap-4 justify-center max-w-4xl">
          {teams.map((t) => (
            <div key={t.id} className="border-2 rounded-lg px-4 py-3" style={{ borderColor: 'var(--purple)' }}>
              <p className="text-lg">{teamName(t.id)}</p>
            </div>
          ))}
        </div>
        <p className="text-2xl opacity-70">{teams.length} equipo{teams.length !== 1 ? 's' : ''} inscrito{teams.length !== 1 ? 's' : ''}</p>
      </main>
    )
  }

  return (
    <main className="flex-1 px-6 py-8 space-y-10">
      <h1 className="font-title text-2xl text-center glow-pink" style={{ color: 'var(--pink)' }}>{tournament.name}</h1>

      {liveMatches.length > 0 && (
        <div className="flex flex-wrap gap-6 justify-center">
          {liveMatches.map((m) => (
            <div
              key={m.id}
              className="border-4 rounded-xl p-6 text-center box-glow-cyan animate-pulse"
              style={{ borderColor: 'var(--cyan)' }}
            >
              <p className="font-title text-xs mb-3" style={{ color: 'var(--cyan)' }}>● en vivo</p>
              <p className="text-3xl">{teamName(m.team_a_id)}</p>
              <p className="text-lg opacity-60 my-1">vs</p>
              <p className="text-3xl">{teamName(m.team_b_id)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-6 overflow-x-auto justify-center">
        {rounds.map((round) => (
          <div key={round} className="min-w-[200px] space-y-3">
            <p className="font-title text-xs text-center" style={{ color: 'var(--cyan)' }}>ronda {round}</p>
            {matches
              .filter((m) => m.round === round)
              .map((m) => (
                <div
                  key={m.id}
                  className="border-2 rounded-lg p-2 text-sm"
                  style={{ borderColor: m.status === 'playing' ? 'var(--cyan)' : 'var(--purple)' }}
                >
                  <MatchRow name={teamName(m.team_a_id)} score={m.score_a} won={m.winner_team_id === m.team_a_id} />
                  <MatchRow name={m.is_bye ? 'BYE' : teamName(m.team_b_id)} score={m.score_b} won={m.winner_team_id === m.team_b_id} />
                </div>
              ))}
          </div>
        ))}
      </div>
    </main>
  )
}

function MatchRow({ name, score, won }: { name: string | null; score: number | null; won: boolean }) {
  return (
    <div className="flex items-center justify-between" style={won ? { color: 'var(--pink)' } : undefined}>
      <span>{name ?? 'por definir'}</span>
      {score !== null && <span className="font-bold">{score}</span>}
    </div>
  )
}
