import 'server-only'
import { supabaseAdmin } from './supabase-admin'

export class AdminAuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Valida que adminToken corresponda al torneo. Lanza AdminAuthError si no. */
export async function requireTournamentAdmin(tournamentId: string, adminToken: string | undefined) {
  if (!adminToken) throw new AdminAuthError('Falta admin_token', 401)

  const { data, error } = await supabaseAdmin
    .from('tournaments')
    .select('id, name, status, format, admin_token')
    .eq('id', tournamentId)
    .single()

  if (error || !data) throw new AdminAuthError('Torneo no encontrado', 404)
  if (data.admin_token !== adminToken) throw new AdminAuthError('admin_token inválido', 403)

  return data
}
