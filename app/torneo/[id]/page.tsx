'use client'

import { useEffect, useState, FormEvent } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { resizeImage } from '@/lib/image'

type Tournament = {
  id: string
  name: string
  status: string
  format: string
}

export default function TorneoPage() {
  const { id } = useParams<{ id: string }>()

  const [tournament, setTournament] = useState<Tournament | null>(null)
  const [loadingTournament, setLoadingTournament] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const [teamName, setTeamName] = useState('')
  const [player1, setPlayer1] = useState('')
  const [player2, setPlayer2] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [registered, setRegistered] = useState(false)

  useEffect(() => {
    let cancelled = false

    supabase
      .from('tournaments')
      .select('id, name, status, format')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          setNotFound(true)
        } else {
          setTournament(data)
        }
        setLoadingTournament(false)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setPhoto(file)
    setPhotoPreview(file ? URL.createObjectURL(file) : null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!player1.trim() || !player2.trim()) {
      setError('Los dos nombres de jugadores son obligatorios')
      return
    }
    if (!photo) {
      setError('La foto del equipo es obligatoria')
      return
    }

    setSubmitting(true)
    try {
      const resized = await resizeImage(photo)
      const path = `${id}/${crypto.randomUUID()}.jpg`

      const { error: uploadError } = await supabase.storage
        .from('team-photos')
        .upload(path, resized, { contentType: 'image/jpeg' })
      if (uploadError) throw uploadError

      const { data: team, error: teamError } = await supabase
        .from('teams')
        .insert([{ tournament_id: id, name: teamName.trim() || null, photo_path: path }])
        .select('id')
        .single()
      if (teamError) throw teamError

      const { error: playersError } = await supabase.from('players').insert([
        { team_id: team.id, name: player1.trim(), slot: 1 },
        { team_id: team.id, name: player2.trim(), slot: 2 },
      ])
      if (playersError) throw playersError

      setRegistered(true)
    } catch (err) {
      console.error(err)
      setError('No se pudo completar la inscripción. Intenta de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingTournament) {
    return <CenteredMessage>cargando...</CenteredMessage>
  }

  if (notFound) {
    return <CenteredMessage color="var(--pink)">Torneo no encontrado</CenteredMessage>
  }

  if (tournament && tournament.status !== 'registration') {
    return (
      <CenteredMessage color="var(--cyan)">
        Las inscripciones para <span className="glow-cyan">{tournament.name}</span> están cerradas.
        <br />
        El bracket ya está en marcha.
      </CenteredMessage>
    )
  }

  if (registered) {
    return (
      <CenteredMessage color="var(--pink)">
        ¡Inscripción completa, {teamName.trim() || `${player1} / ${player2}`}!
        <br />
        Espera a que el admin cierre las inscripciones para ver el bracket.
      </CenteredMessage>
    )
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-title text-2xl glow-pink" style={{ color: 'var(--pink)' }}>
            {tournament?.name}
          </h1>
          <p className="opacity-70">inscribe tu equipo</p>
        </div>

        <div className="space-y-4 border-2 rounded-lg p-6 box-glow-cyan" style={{ borderColor: 'var(--cyan)' }}>
          <Field label="Nombre del equipo (opcional)">
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Ej: Los Anotadores"
              className="input"
            />
          </Field>

          <Field label="Jugador 1">
            <input
              type="text"
              value={player1}
              onChange={(e) => setPlayer1(e.target.value)}
              placeholder="Nombre"
              className="input"
              required
            />
          </Field>

          <Field label="Jugador 2">
            <input
              type="text"
              value={player2}
              onChange={(e) => setPlayer2(e.target.value)}
              placeholder="Nombre"
              className="input"
              required
            />
          </Field>

          <Field label="Foto del equipo">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={onPhotoChange}
              className="input"
              required
            />
            {photoPreview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoPreview}
                alt="Preview"
                className="mt-3 w-full max-h-56 object-cover rounded border-2"
                style={{ borderColor: 'var(--purple)' }}
              />
            )}
          </Field>

          {error && <p style={{ color: 'var(--pink)' }}>{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="font-title w-full py-3 rounded text-sm disabled:opacity-40"
            style={{ background: 'var(--pink)', color: '#0a0118' }}
          >
            {submitting ? 'Inscribiendo...' : 'Inscribirse'}
          </button>
        </div>
      </form>

      <style jsx global>{`
        .input {
          width: 100%;
          background: rgba(0, 0, 0, 0.4);
          border: 2px solid var(--purple);
          border-radius: 0.25rem;
          padding: 0.5rem 0.75rem;
          font-size: 1.25rem;
          color: var(--foreground);
        }
      `}</style>
    </main>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block font-title text-xs" style={{ color: 'var(--cyan)' }}>
        {label}
      </span>
      {children}
    </label>
  )
}

function CenteredMessage({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10 text-center">
      <p className="text-xl" style={{ color: color ?? 'var(--foreground)' }}>
        {children}
      </p>
    </main>
  )
}
