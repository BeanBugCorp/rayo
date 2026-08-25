'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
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

export default function AdminPage() {
  const { id } = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const adminToken = searchParams.get('token') ?? ''

  const [tournament, setTournament] = useState<Tournament | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [players, setPlayers] = useState<Player[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, { a: string; b: string }>>({})

  const load = useCallback(async () => {
    const { data: t } = await supabase
      .from('tournaments')
      .select('id, name, status, champion_team_id')
      .eq('id', id)
      .single()
    if (!t) {
      setError('Torneo no encontrado')
      setLoading(false)
      return
    }
    setTournament(t)

    const { data: teamsData } = await supabase
      .from('teams')
      .select('id, name, photo_path')
      .eq('tournament_id', id)
    setTeams(teamsData ?? [])

    const teamIds = (teamsData ?? []).map((tm) => tm.id)
    if (teamIds.length > 0) {
      const { data: playersData } = await supabase.from('players').select('id, team_id, name, slot').in('team_id', teamIds)
      setPlayers(playersData ?? [])
    }

    if (t.status !== 'registration') {
      const { data: matchesData } = await supabase
        .from('matches')
        .select('id, round, slot, team_a_id, team_b_id, status, is_bye, winner_team_id, score_a, score_b')
        .eq('tournament_id', id)
        .order('round', { ascending: true })
        .order('slot', { ascending: true })
      setMatches(matchesData ?? [])
    }

    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const teamName = (teamId: string | null) => {
    if (!teamId) return null
    const team = teams.find((t) => t.id === teamId)
    if (!team) return '???'
    return team.name || playersLabel(teamId)
  }

  const playersLabel = (teamId: string) => {
    const ps = players.filter((p) => p.team_id === teamId).sort((a, b) => a.slot - b.slot)
    return ps.map((p) => p.name).join(' / ') || 'Equipo sin nombre'
  }

  const photoUrl = (path: string | null) => {
    if (!path) return null
    return supabase.storage.from('team-photos').getPublicUrl(path).data.publicUrl
  }

  const closeRegistration = async () => {
    if (!confirm('¿Cerrar inscripciones y generar el bracket? No se puede deshacer.')) return
    setClosing(true)
    setError(null)
    try {
      const res = await fetch(`/api/tournaments/${id}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminToken }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cerrando inscripciones')
    } finally {
      setClosing(false)
    }
  }

  const toggleSpotlight = async (matchId: string, live: boolean) => {
    setError(null)
    try {
      const res = await fetch(`/api/tournaments/${id}/matches/${matchId}/spotlight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminToken, live }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error actualizando spotlight')
    }
  }

  const submitResult = async (matchId: string) => {
    const draft = scores[matchId]
    const scoreA = Number(draft?.a)
    const scoreB = Number(draft?.b)
    if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB) || scoreA === scoreB) {
      setError('Ingresa dos puntajes distintos')
      return
    }
    setSavingId(matchId)
    setError(null)
    try {
      const res = await fetch(`/api/tournaments/${id}/matches/${matchId}/result`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminToken, scoreA, scoreB }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error guardando resultado')
    } finally {
      setSavingId(null)
    }
  }

  if (loading) return <Centered>cargando...</Centered>
  if (error && !tournament) return <Centered color="var(--pink)">{error}</Centered>
  if (!tournament) return null

  const rounds = Array.from(new Set(matches.map((m) => m.round))).sort((a, b) => a - b)

  return (
    <main className="flex-1 px-4 py-10 max-w-5xl mx-auto w-full space-y-8">
      <div className="text-center space-y-1">
        <h1 className="font-title text-2xl glow-pink" style={{ color: 'var(--pink)' }}>
          {tournament.name}
        </h1>
        <p className="text-xs opacity-70 font-title" style={{ color: 'var(--cyan)' }}>
          panel de admin — {tournament.status}
        </p>
      </div>

      {error && <p className="text-center" style={{ color: 'var(--pink)' }}>{error}</p>}

      {tournament.status === 'finished' && tournament.champion_team_id && (
        <div className="text-center border-2 rounded-lg p-6 box-glow-pink" style={{ borderColor: 'var(--pink)' }}>
          <p className="font-title text-xs mb-2" style={{ color: 'var(--cyan)' }}>🏆 campeón</p>
          <p className="text-2xl glow-pink" style={{ color: 'var(--pink)' }}>{teamName(tournament.champion_team_id)}</p>
        </div>
      )}

      {tournament.status === 'registration' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="font-title text-xs" style={{ color: 'var(--cyan)' }}>
              {teams.length} equipo{teams.length !== 1 ? 's' : ''} inscrito{teams.length !== 1 ? 's' : ''}
            </p>
            <button
              onClick={closeRegistration}
              disabled={closing || teams.length < 2}
              className="font-title text-xs px-4 py-3 rounded disabled:opacity-40"
              style={{ background: 'var(--pink)', color: '#0a0118' }}
            >
              {closing ? 'Generando...' : 'Cerrar inscripciones y generar bracket'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {teams.map((team) => (
              <div key={team.id} className="border-2 rounded-lg p-3 text-center" style={{ borderColor: 'var(--purple)' }}>
                {photoUrl(team.photo_path) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl(team.photo_path)!} alt="" className="w-full h-24 object-cover rounded mb-2" />
                )}
                <p className="text-sm font-bold">{team.name || 'Sin nombre'}</p>
                <p className="text-xs opacity-70">{playersLabel(team.id)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tournament.status !== 'registration' && (
        <div className="flex gap-6 overflow-x-auto pb-4">
          {rounds.map((round) => (
            <div key={round} className="min-w-[220px] space-y-4">
              <p className="font-title text-xs text-center" style={{ color: 'var(--cyan)' }}>
                ronda {round}
              </p>
              {matches
                .filter((m) => m.round === round)
                .map((m) => (
                  <div
                    key={m.id}
                    className="border-2 rounded-lg p-3 space-y-2"
                    style={{ borderColor: m.status === 'playing' ? 'var(--cyan)' : 'var(--purple)' }}
                  >
                    <MatchRow name={teamName(m.team_a_id)} score={m.score_a} won={m.winner_team_id === m.team_a_id} />
                    <MatchRow name={m.is_bye ? 'BYE' : teamName(m.team_b_id)} score={m.score_b} won={m.winner_team_id === m.team_b_id} />

                    {m.status !== 'done' && m.team_a_id && m.team_b_id && (
                      <>
                        <button
                          onClick={() => toggleSpotlight(m.id, m.status !== 'playing')}
                          className="w-full font-title text-xs py-1 rounded"
                          style={
                            m.status === 'playing'
                              ? { background: 'var(--cyan)', color: '#0a0118' }
                              : { border: '1px solid var(--cyan)', color: 'var(--cyan)' }
                          }
                        >
                          {m.status === 'playing' ? '● en spotlight' : 'poner en spotlight'}
                        </button>

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="number"
                            placeholder="0"
                            className="w-12 bg-black/40 border rounded px-1 text-center"
                            style={{ borderColor: 'var(--cyan)' }}
                            value={scores[m.id]?.a ?? ''}
                            onChange={(e) => setScores((s) => ({ ...s, [m.id]: { a: e.target.value, b: s[m.id]?.b ?? '' } }))}
                          />
                          <span className="opacity-50">-</span>
                          <input
                            type="number"
                            placeholder="0"
                            className="w-12 bg-black/40 border rounded px-1 text-center"
                            style={{ borderColor: 'var(--cyan)' }}
                            value={scores[m.id]?.b ?? ''}
                            onChange={(e) => setScores((s) => ({ ...s, [m.id]: { a: s[m.id]?.a ?? '', b: e.target.value } }))}
                          />
                          <button
                            onClick={() => submitResult(m.id)}
                            disabled={savingId === m.id}
                            className="ml-auto font-title text-xs px-2 py-1 rounded disabled:opacity-40"
                            style={{ background: 'var(--pink)', color: '#0a0118' }}
                          >
                            ✓
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </main>
  )
}

function MatchRow({ name, score, won }: { name: string | null; score: number | null; won: boolean }) {
  return (
    <div className="flex items-center justify-between text-sm" style={won ? { color: 'var(--pink)' } : undefined}>
      <span>{name ?? 'por definir'}</span>
      {score !== null && <span className="font-bold">{score}</span>}
    </div>
  )
}

function Centered({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10 text-center">
      <p className="text-xl" style={{ color: color ?? 'var(--foreground)' }}>{children}</p>
    </main>
  )
}
