// Storage behind one small interface, so the Worker logic can be tested
// against an in-memory copy. `d1Store` is the real one (Cloudflare D1).

export function d1Store(db) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first();
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results ?? [];
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run();

  return {
    getToken: (provider) => one("SELECT * FROM oauth_tokens WHERE provider = ?", provider),
    async saveToken(provider, t, now) {
      await run(
        `INSERT INTO oauth_tokens (provider, user_id, access_enc, refresh_enc, expires_at, scope, updated_at, refreshing_until)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(provider) DO UPDATE SET user_id = COALESCE(excluded.user_id, oauth_tokens.user_id),
           access_enc = excluded.access_enc, refresh_enc = excluded.refresh_enc, expires_at = excluded.expires_at,
           scope = excluded.scope, updated_at = excluded.updated_at, refreshing_until = NULL`,
        provider, t.user_id ?? null, t.access_enc, t.refresh_enc, t.expires_at, t.scope ?? null, now
      );
    },
    deleteToken: (provider) => run("DELETE FROM oauth_tokens WHERE provider = ?", provider),
    async tryLock(provider, until, now) {
      const r = await run(
        "UPDATE oauth_tokens SET refreshing_until = ? WHERE provider = ? AND (refreshing_until IS NULL OR refreshing_until < ?)",
        until, provider, now
      );
      return (r.meta?.changes ?? 0) > 0;
    },
    unlock: (provider) => run("UPDATE oauth_tokens SET refreshing_until = NULL WHERE provider = ?", provider),

    putState: (state, provider, now) =>
      run("INSERT INTO oauth_states (state, provider, created_at) VALUES (?, ?, ?)", state, provider, now),
    async takeState(state) {
      const row = await one("SELECT * FROM oauth_states WHERE state = ?", state);
      if (row) await run("DELETE FROM oauth_states WHERE state = ?", state);
      return row;
    },
    pruneStates: (before) => run("DELETE FROM oauth_states WHERE created_at < ?", before),

    async getRecords(kind, ids) {
      const out = new Map();
      for (let i = 0; i < ids.length; i += 50) {
        const chunk = ids.slice(i, i + 50);
        const rows = await all(
          `SELECT id, data FROM records WHERE kind = ? AND id IN (${chunk.map(() => "?").join(",")})`,
          kind, ...chunk
        );
        for (const r of rows) out.set(r.id, JSON.parse(r.data));
      }
      return out;
    },
    async upsertRecords(kind, records, seq) {
      const stamp = () => (typeof seq === "function" ? seq() : seq);
      const stmt = db.prepare(
        `INSERT INTO records (kind, id, date, data, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(kind, id) DO UPDATE SET date = excluded.date, data = excluded.data, updated_at = excluded.updated_at
         WHERE records.data <> excluded.data`
      );
      for (let i = 0; i < records.length; i += 50) {
        await db.batch(records.slice(i, i + 50).map((r) => stmt.bind(kind, r.id, r.date ?? null, JSON.stringify(r.data), stamp())));
      }
    },
    async recordsSince(since, limit) {
      return (
        await all("SELECT kind, id, data, updated_at FROM records WHERE updated_at > ? ORDER BY updated_at LIMIT ?", since, limit)
      ).map((r) => ({ kind: r.kind, id: r.id, data: JSON.parse(r.data), updated_at: r.updated_at }));
    },

    getCursor: (provider) => one("SELECT * FROM sync_cursor WHERE provider = ?", provider),
    async setCursor(provider, patch) {
      const prev = (await one("SELECT * FROM sync_cursor WHERE provider = ?", provider)) ?? {};
      const next = { last_update: null, last_run: null, last_error: null, ...prev, ...patch };
      await run(
        `INSERT INTO sync_cursor (provider, last_update, last_run, last_error) VALUES (?, ?, ?, ?)
         ON CONFLICT(provider) DO UPDATE SET last_update = excluded.last_update, last_run = excluded.last_run, last_error = excluded.last_error`,
        provider, next.last_update, next.last_run, next.last_error
      );
    },

    // true if this event was already handled
    async seenWebhook(provider, eventId, now) {
      const r = await run(
        "INSERT OR IGNORE INTO webhook_seen (provider, event_id, received_at) VALUES (?, ?, ?)",
        provider, eventId, now
      );
      return (r.meta?.changes ?? 0) === 0;
    },
    pruneWebhooks: (before) => run("DELETE FROM webhook_seen WHERE received_at < ?", before),

    // Morning push (Phase 5): the phones signed up, and the notes they sent.
    async listPushSubs() {
      return (await all("SELECT * FROM push_subs")).map((r) => ({ ...r, sub: JSON.parse(r.sub) }));
    },
    async getPushSub(endpoint) {
      const r = await one("SELECT * FROM push_subs WHERE endpoint = ?", endpoint);
      return r ? { ...r, sub: JSON.parse(r.sub) } : null;
    },
    savePushSub: (s, now) =>
      run(
        `INSERT INTO push_subs (endpoint, sub, time, tz, last_sent, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET sub = excluded.sub, time = excluded.time, tz = excluded.tz,
           last_sent = excluded.last_sent, updated_at = excluded.updated_at`,
        s.endpoint, JSON.stringify(s.sub), s.time, s.tz, s.last_sent ?? null, now
      ),
    deletePushSub: (endpoint) => run("DELETE FROM push_subs WHERE endpoint = ?", endpoint),
    markPushSent: (endpoint, date) => run("UPDATE push_subs SET last_sent = ? WHERE endpoint = ?", date, endpoint),
    async putPushSummaries(days, now) {
      const stmt = db.prepare(
        `INSERT INTO push_summary (date, data, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
      );
      const rows = Object.entries(days).map(([date, d]) => stmt.bind(date, JSON.stringify(d), now));
      if (rows.length) await db.batch(rows);
    },
    async getPushSummary(date) {
      const r = await one("SELECT data FROM push_summary WHERE date = ?", date);
      return r ? JSON.parse(r.data) : null;
    },
    prunePushSummaries: (beforeDate) => run("DELETE FROM push_summary WHERE date < ?", beforeDate),

    // Count one AI request for the day; false once the cap is reached.
    async countAiCall(day, cap) {
      const r = await run(
        `INSERT INTO ai_usage (day, calls) VALUES (?, 1)
         ON CONFLICT(day) DO UPDATE SET calls = ai_usage.calls + 1 WHERE ai_usage.calls < ?`,
        day, cap
      );
      return (r.meta?.changes ?? 0) > 0;
    },
  };
}

// Same interface, in memory. Used by the tests.
export function memoryStore() {
  const tokens = new Map();
  const states = new Map();
  const records = new Map(); // `${kind}:${id}` → { kind, id, date, data, updated_at }
  const cursors = new Map();
  const seen = new Set();
  return {
    tokens,
    records,
    async getToken(p) { return tokens.get(p) ?? null; },
    async saveToken(p, t, now) {
      const prev = tokens.get(p) ?? {};
      tokens.set(p, { ...t, user_id: t.user_id ?? prev.user_id ?? null, provider: p, updated_at: now, refreshing_until: null });
    },
    async deleteToken(p) { tokens.delete(p); },
    async tryLock(p, until, now) {
      const t = tokens.get(p);
      if (!t || (t.refreshing_until && t.refreshing_until >= now)) return false;
      t.refreshing_until = until;
      return true;
    },
    async unlock(p) { const t = tokens.get(p); if (t) t.refreshing_until = null; },
    async putState(s, provider, now) { states.set(s, { state: s, provider, created_at: now }); },
    async takeState(s) { const r = states.get(s) ?? null; states.delete(s); return r; },
    async pruneStates(before) { for (const [k, v] of states) if (v.created_at < before) states.delete(k); },
    async getRecords(kind, ids) {
      const out = new Map();
      for (const id of ids) { const r = records.get(`${kind}:${id}`); if (r) out.set(id, r.data); }
      return out;
    },
    async upsertRecords(kind, list, seq) {
      for (const r of list) {
        const key = `${kind}:${r.id}`;
        const prev = records.get(key);
        if (prev && JSON.stringify(prev.data) === JSON.stringify(r.data)) continue;
        records.set(key, { kind, id: r.id, date: r.date ?? null, data: r.data, updated_at: typeof seq === "function" ? seq() : seq });
      }
    },
    async recordsSince(since, limit) {
      return [...records.values()].filter((r) => r.updated_at > since).sort((a, b) => a.updated_at - b.updated_at).slice(0, limit);
    },
    async getCursor(p) { return cursors.get(p) ?? null; },
    async setCursor(p, patch) { cursors.set(p, { last_update: null, last_run: null, last_error: null, ...(cursors.get(p) ?? {}), ...patch }); },
    async seenWebhook(p, id) { const k = `${p}:${id}`; if (seen.has(k)) return true; seen.add(k); return false; },
    async pruneWebhooks() {},
    pushSubs: new Map(),
    pushSummary: new Map(),
    async listPushSubs() { return [...this.pushSubs.values()].map((s) => ({ ...s })); },
    async getPushSub(endpoint) { const s = this.pushSubs.get(endpoint); return s ? { ...s } : null; },
    async savePushSub(s, now) { this.pushSubs.set(s.endpoint, { ...s, last_sent: s.last_sent ?? null, updated_at: now }); },
    async deletePushSub(endpoint) { this.pushSubs.delete(endpoint); },
    async markPushSent(endpoint, date) { const s = this.pushSubs.get(endpoint); if (s) s.last_sent = date; },
    async putPushSummaries(days) { for (const [d, v] of Object.entries(days)) this.pushSummary.set(d, v); },
    async getPushSummary(date) { return this.pushSummary.get(date) ?? null; },
    async prunePushSummaries(before) { for (const d of this.pushSummary.keys()) if (d < before) this.pushSummary.delete(d); },
    aiCalls: new Map(),
    async countAiCall(day, cap) {
      const n = this.aiCalls.get(day) ?? 0;
      if (n >= cap) return false;
      this.aiCalls.set(day, n + 1);
      return true;
    },
  };
}
