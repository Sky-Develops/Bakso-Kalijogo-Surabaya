-- Run this in Supabase SQL Editor for an existing database.
-- It ensures dining_tables & qr_sessions columns, RLS policies, grants, and realtime are configured.

ALTER TABLE dining_tables
  ADD COLUMN IF NOT EXISTS qr_code_url TEXT;

CREATE TABLE IF NOT EXISTS qr_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id     UUID NOT NULL REFERENCES dining_tables(id) ON DELETE CASCADE,
  table_number INT NOT NULL,
  token        TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  is_active    BOOLEAN NOT NULL DEFAULT true,
  expires_at   TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '12 hours'),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_sessions_table_id ON qr_sessions(table_id);
CREATE INDEX IF NOT EXISTS idx_qr_sessions_token ON qr_sessions(token);

ALTER TABLE dining_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_sessions ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON dining_tables TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON dining_tables TO authenticated;
GRANT SELECT ON qr_sessions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON qr_sessions TO authenticated;

DROP POLICY IF EXISTS "dining_tables_select_all" ON dining_tables;
DROP POLICY IF EXISTS "dining_tables_insert_admin" ON dining_tables;
DROP POLICY IF EXISTS "dining_tables_update_admin" ON dining_tables;
DROP POLICY IF EXISTS "dining_tables_delete_admin" ON dining_tables;

CREATE POLICY "dining_tables_select_all"
  ON dining_tables FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "dining_tables_insert_admin"
  ON dining_tables FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "dining_tables_update_admin"
  ON dining_tables FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "dining_tables_delete_admin"
  ON dining_tables FOR DELETE
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "qr_sessions_select_all" ON qr_sessions;
DROP POLICY IF EXISTS "qr_sessions_insert_admin" ON qr_sessions;
DROP POLICY IF EXISTS "qr_sessions_update_admin" ON qr_sessions;
DROP POLICY IF EXISTS "qr_sessions_delete_admin" ON qr_sessions;

CREATE POLICY "qr_sessions_select_all"
  ON qr_sessions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "qr_sessions_insert_admin"
  ON qr_sessions FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "qr_sessions_update_admin"
  ON qr_sessions FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "qr_sessions_delete_admin"
  ON qr_sessions FOR DELETE
  TO authenticated
  USING (true);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE dining_tables;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE qr_sessions;
EXCEPTION
  WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

UPDATE dining_tables
SET qr_code_url = NULL
WHERE qr_code_url = '';
