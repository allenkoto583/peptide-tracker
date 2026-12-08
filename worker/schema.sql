-- D1 schema for the Peptides Worker. Apply with:
--   npx wrangler d1 execute peptides --remote --file=worker/schema.sql
-- Every statement is safe to run again.

-- One row per connected service. Tokens are AES-GCM encrypted with the
-- TOKEN_KEY secret, so a copy of the database alone can't use them.
CREATE TABLE IF NOT EXISTS oauth_tokens (
  provider TEXT PRIMARY KEY,          -- 'withings' | 'whoop'
  user_id TEXT,
  access_enc TEXT NOT NULL,
  refresh_enc TEXT NOT NULL,
  expires_at INTEGER NOT NULL,        -- ms since epoch
  scope TEXT,
  updated_at INTEGER NOT NULL,
  refreshing_until INTEGER            -- a short lock so two refreshes never race
);

-- OAuth `state` values handed out by /connect, valid for 10 minutes.
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Normalized data, one JSON blob per record:
--   kind 'body'     Withings measurement group  (id = 'wi-<minute>')
--   kind 'day'      WHOOP physiological day      (id = 'yyyy-mm-dd')
CREATE TABLE IF NOT EXISTS records (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  date TEXT,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (kind, id)
);
CREATE INDEX IF NOT EXISTS records_updated ON records (updated_at);

-- Where each provider's incremental pull left off.
CREATE TABLE IF NOT EXISTS sync_cursor (
  provider TEXT PRIMARY KEY,
  last_update INTEGER,                -- Withings `lastupdate` (seconds)
  last_run INTEGER,                   -- ms since epoch
  last_error TEXT
);

-- Webhook de-duplication (WHOOP trace_id).
CREATE TABLE IF NOT EXISTS webhook_seen (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  PRIMARY KEY (provider, event_id)
);

-- Morning push (Phase 5): each phone signed up, its time and time zone,
-- and the last local date a note went out.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  sub TEXT NOT NULL,                  -- { endpoint, keys: { p256dh, auth } }
  time TEXT NOT NULL,                 -- 'HH:MM', local
  tz TEXT NOT NULL,                   -- IANA zone, e.g. 'America/Chicago'
  last_sent TEXT,                     -- 'yyyy-mm-dd', local
  updated_at INTEGER NOT NULL
);

-- The next few mornings' notes, as the phone sent them (only those lines).
CREATE TABLE IF NOT EXISTS push_summary (
  date TEXT PRIMARY KEY,              -- 'yyyy-mm-dd', local
  data TEXT NOT NULL,                 -- { items: [{ id, tone, text }], due: [text] }
  updated_at INTEGER NOT NULL
);

-- AI requests per UTC day, for the daily cap (Phase 4).
CREATE TABLE IF NOT EXISTS ai_usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL
);
