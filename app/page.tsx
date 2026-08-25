'use client'

import { useState } from 'react'
import QRCode from 'qrcode'

type CreatedTournament = {
  publicUrl: string
  adminUrl: string
  qrDataUrl: string
}

export default function Home() {
  const [tournamentName, setTournamentName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedTournament | null>(null)

  const createTournament = async () => {
    const name = tournamentName.trim()
    if (!name) return

    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/tournaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Error creando el torneo')
      }

      const { id, adminToken } = await res.json()

      const origin = window.location.origin
      const publicUrl = `${origin}/torneo/${id}`
      const adminUrl = `${origin}/torneo/${id}/admin?token=${adminToken}`
      const qrDataUrl = await QRCode.toDataURL(publicUrl, {
        margin: 1,
        color: { dark: '#0a0118', light: '#35e6ff' },
      })

      setCreated({ publicUrl, adminUrl, qrDataUrl })
    } catch (err) {
      console.error('Error:', err)
      setError(err instanceof Error ? err.message : 'Error creando el torneo')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <h1 className="font-title text-3xl md:text-4xl glow-pink" style={{ color: 'var(--pink)' }}>
            RAYO
          </h1>
          <p className="text-cyan-200 opacity-80">torneos relámpago de beer pong</p>
        </div>

        {!created && (
          <div className="space-y-4 border-2 rounded-lg p-6 box-glow-cyan" style={{ borderColor: 'var(--cyan)' }}>
            <label className="block font-title text-xs" style={{ color: 'var(--cyan)' }}>
              Nombre del torneo
            </label>
            <input
              type="text"
              placeholder="Ej: Beer Pong Viernes"
              value={tournamentName}
              onChange={(e) => setTournamentName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createTournament()}
              className="w-full bg-black/40 border-2 rounded px-4 py-3 text-2xl outline-none focus:box-glow-cyan"
              style={{ borderColor: 'var(--purple)', color: 'var(--foreground)' }}
            />
            {error && <p className="text-sm" style={{ color: 'var(--pink)' }}>{error}</p>}
            <button
              onClick={createTournament}
              disabled={loading || !tournamentName.trim()}
              className="font-title w-full py-3 rounded text-sm disabled:opacity-40 transition"
              style={{ background: 'var(--pink)', color: '#0a0118' }}
            >
              {loading ? 'Creando...' : 'Crear Torneo'}
            </button>
          </div>
        )}

        {created && (
          <div className="space-y-6 border-2 rounded-lg p-6 box-glow-pink text-center" style={{ borderColor: 'var(--pink)' }}>
            <p className="font-title text-xs glow-cyan" style={{ color: 'var(--cyan)' }}>
              ¡Torneo creado!
            </p>

            <div className="bg-white p-3 rounded inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={created.qrDataUrl} alt="QR de inscripción" className="w-48 h-48" />
            </div>

            <LinkRow label="Link público (compártelo / QR)" url={created.publicUrl} color="var(--cyan)" />
            <LinkRow label="Link secreto de admin (guárdalo tú)" url={created.adminUrl} color="var(--purple)" />

            <a
              href={created.adminUrl}
              className="font-title inline-block w-full py-3 rounded text-sm"
              style={{ background: 'var(--cyan)', color: '#0a0118' }}
            >
              Ir al panel de admin
            </a>
          </div>
        )}
      </div>
    </main>
  )
}

function LinkRow({ label, url, color }: { label: string; url: string; color: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="text-left space-y-1">
      <p className="text-xs opacity-70">{label}</p>
      <button
        onClick={copy}
        className="w-full text-left border rounded px-3 py-2 text-sm break-all"
        style={{ borderColor: color }}
      >
        {url}
        <span className="block text-xs opacity-60 mt-1">{copied ? 'copiado ✓' : 'toca para copiar'}</span>
      </button>
    </div>
  )
}
