-- Ejecutar en Supabase Dashboard > SQL Editor
-- Habilita Realtime (postgres_changes) para las tablas que la pantalla
-- grande necesita escuchar en vivo. Sin esto, los INSERT/UPDATE no emiten
-- eventos aunque el cliente se suscriba (falla en silencio, sin error).

ALTER PUBLICATION supabase_realtime ADD TABLE tournaments;
ALTER PUBLICATION supabase_realtime ADD TABLE teams;
ALTER PUBLICATION supabase_realtime ADD TABLE matches;
