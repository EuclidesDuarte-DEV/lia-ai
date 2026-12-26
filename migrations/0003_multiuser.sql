-- Account-scoped storage; previous single-owner records stay intact.
CREATE TABLE IF NOT EXISTS lia3_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lia3_sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES lia3_users(id), expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lia3_sessions_expiry ON lia3_sessions(expires);
CREATE TABLE IF NOT EXISTS lia3_auth_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lia3_turns (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, user TEXT NOT NULL, assistant TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lia3_turns_user ON lia3_turns(user_id,id);
CREATE TABLE IF NOT EXISTS lia3_memory (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, fact TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lia3_memory_user ON lia3_memory(user_id,created_at);
CREATE TABLE IF NOT EXISTS lia3_files (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lia3_files_user ON lia3_files(user_id);
CREATE TABLE IF NOT EXISTS lia3_outputs (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS lia3_outputs_user ON lia3_outputs(user_id);
