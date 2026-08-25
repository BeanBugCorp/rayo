-- Ejecutar en Supabase Dashboard > SQL Editor
-- Necesario ademas de las RLS policies: sin estos GRANT, PostgREST
-- rechaza el acceso con "permission denied" antes de siquiera evaluar RLS.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tournaments TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO anon, authenticated, service_role;

-- Si las tablas usan columnas serial/identity con secuencias propias,
-- tambien hace falta esto para poder hacer INSERT sin especificar el id:
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Defensa en profundidad: admin_token es el "password" secreto del torneo
-- (va en el link de admin, no en el link publico/QR). anon NO debe poder
-- leerlo nunca, ni siquiera si el frontend hace `select('*')` por error.
-- Esto bloquea esa columna especifica a nivel de base de datos.
REVOKE SELECT ON public.tournaments FROM anon, authenticated;
GRANT SELECT (id, name, format, status, champion_team_id, created_at, expires_at)
  ON public.tournaments TO anon, authenticated;
