// ---------------------------------------------------------------------------
// Wearables: turn Withings scale data and WHOOP data into the app's own
// records. Pure functions, shared by the app (file import) and the Worker
// (API sync), so both produce exactly the same shape.
// ---------------------------------------------------------------------------
//
// Body record (Withings), one per weigh-in:
//   { id: "wi-<unix minute>", source: "withings", t (ms), date: "yyyy-mm-dd",
//     weightLb, fatPct, fatLb, leanLb, muscleLb, waterLb, boneLb,
//     visceralFat, bmrKcal, manual, model }
// The id is the minute of the reading, so the same weigh-in arriving from a
// file and later from the API is stored once.
//
// Day record (WHOOP), one per physiological day, keyed by the wake-up date:
//   { date, source: "whoop", recovery, rhr, hrv, spo2, skinTempC,
//     strain, kcal, avgHr, maxHr,
//     sleepMin, inBedMin, lightMin, deepMin, remMin, awakeMin, sleepNeedMin,
//     sleepPerformance, sleepEfficiency, sleepConsistency, respRate }
// Fields arrive in pieces (a cycle, then a sleep, then a recovery), so day
// records are merged field by field, never replaced.

export const KG_TO_LB = 2.2046226218;

const round = (v, dp = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** dp) / 10 ** dp : null);

// Local calendar date of an instant in an IANA zone ("America/Chicago").
// Falls back to the device's own zone.
export function localDate(ms, timeZone) {
  const d = new Date(ms);
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const get = (t) => parts.find((p) => p.type === t)?.value;
      return `${get("year")}-${get("month")}-${get("day")}`;
    } catch {
      // Unknown zone: use the device's.
    }
  }
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ----- Withings -------------------------------------------------------------

// Measure type codes from the Withings getmeas reference.
export const WITHINGS_TYPES = {
  1: "weightKg",
  5: "leanKg", // fat-free mass
  6: "fatPct",
  8: "fatKg",
  76: "muscleKg",
  77: "waterKg",
  88: "boneKg",
  170: "visceralFat",
  226: "bmrKcal",
};
export const WITHINGS_MEASTYPES = "1,5,6,8,76,77,88,170,226";

export function bodyId(ms) {
  return `wi-${Math.round(ms / 60000)}`;
}

// Fill in what can be derived and convert masses to pounds.
export function finishBody(raw) {
  const kg = (k) => (Number.isFinite(raw[k]) ? raw[k] : null);
  const weightKg = kg("weightKg");
  let fatKg = kg("fatKg");
  let leanKg = kg("leanKg");
  let fatPct = Number.isFinite(raw.fatPct) ? raw.fatPct : null;
  if (weightKg) {
    if (fatPct == null && fatKg != null) fatPct = (fatKg / weightKg) * 100;
    if (fatKg == null && fatPct != null) fatKg = (weightKg * fatPct) / 100;
    if (leanKg == null && fatKg != null) leanKg = weightKg - fatKg;
  }
  const lb = (v) => (v == null ? null : round(v * KG_TO_LB));
  const rec = {
    id: raw.id ?? bodyId(raw.t),
    source: raw.source ?? "withings",
    t: raw.t,
    date: raw.date,
    weightLb: lb(weightKg),
    fatPct: fatPct == null ? null : round(fatPct, 1),
    fatLb: lb(fatKg),
    leanLb: lb(leanKg),
    muscleLb: lb(kg("muscleKg")),
    waterLb: lb(kg("waterKg")),
    boneLb: lb(kg("boneKg")),
    visceralFat: Number.isFinite(raw.visceralFat) ? round(raw.visceralFat, 1) : null,
    bmrKcal: Number.isFinite(raw.bmrKcal) ? Math.round(raw.bmrKcal) : null,
    manual: !!raw.manual,
    model: raw.model ?? null,
  };
  for (const k of Object.keys(rec)) if (rec[k] === null) delete rec[k];
  return rec;
}

// getmeas response body → body records. Skips goals (category 2) and
// readings the scale couldn't assign to this person (attrib 1).
export function normalizeWithings(body, { timeZone } = {}) {
  const tz = timeZone ?? body?.timezone;
  const out = [];
  for (const g of body?.measuregrps ?? []) {
    if (g.category != null && g.category !== 1) continue;
    if (g.attrib === 1) continue;
    const t = Number(g.date) * 1000;
    if (!Number.isFinite(t)) continue;
    const raw = { t, date: localDate(t, tz), manual: g.attrib === 2 || g.attrib === 4, model: g.model ?? null };
    for (const m of g.measures ?? []) {
      const key = WITHINGS_TYPES[m.type];
      if (key) raw[key] = Number(m.value) * Math.pow(10, Number(m.unit));
    }
    if (raw.weightKg == null && raw.fatPct == null && raw.fatKg == null) continue;
    out.push(finishBody(raw));
  }
  return out;
}

// ----- WHOOP ----------------------------------------------------------------

// "-05:00" → −300 minutes.
export function offsetMinutes(str) {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(String(str ?? "").trim());
  if (!m) return 0;
  const v = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === "-" ? -v : v;
}

function dateAtOffset(iso, offset, shiftHours = 0) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const local = new Date(ms + offsetMinutes(offset) * 60000 + shiftHours * 3600000);
  return local.toISOString().slice(0, 10);
}

// A WHOOP cycle starts when you fall asleep, so it belongs to the day you
// wake into: the start plus 12 hours lands on that date whether you went to
// bed at 9pm or 2am.
export function cycleDate(cycle) {
  return dateAtOffset(cycle.start, cycle.timezone_offset, 12);
}

const min = (ms) => (Number.isFinite(ms) ? Math.round(ms / 60000) : null);

function prune(rec) {
  for (const k of Object.keys(rec)) if (rec[k] == null || Number.isNaN(rec[k])) delete rec[k];
  return rec;
}

// Collections from the v2 API → partial day records (several may share a date).
export function normalizeWhoop({ cycles = [], sleeps = [], recoveries = [] } = {}, { fallbackOffset = "+00:00" } = {}) {
  const out = [];
  const cycleDates = new Map();
  for (const c of cycles) {
    const date = cycleDate(c);
    if (!date) continue;
    cycleDates.set(String(c.id), date);
    if (c.score_state !== "SCORED" || !c.score) continue;
    out.push(
      prune({
        date,
        source: "whoop",
        strain: round(c.score.strain, 1),
        kcal: Number.isFinite(c.score.kilojoule) ? Math.round(c.score.kilojoule / 4.184) : null,
        avgHr: c.score.average_heart_rate,
        maxHr: c.score.max_heart_rate,
      })
    );
  }
  const sleepDates = new Map();
  for (const s of sleeps) {
    if (s.nap) continue;
    const date = (s.cycle_id != null && cycleDates.get(String(s.cycle_id))) || dateAtOffset(s.end, s.timezone_offset);
    if (!date) continue;
    sleepDates.set(String(s.id), date);
    if (s.score_state !== "SCORED" || !s.score) continue;
    const st = s.score.stage_summary ?? {};
    const need = s.score.sleep_needed ?? {};
    const light = st.total_light_sleep_time_milli;
    const deep = st.total_slow_wave_sleep_time_milli;
    const rem = st.total_rem_sleep_time_milli;
    const asleep = [light, deep, rem].every(Number.isFinite) ? light + deep + rem : null;
    const needMs = [need.baseline_milli, need.need_from_sleep_debt_milli, need.need_from_recent_strain_milli, need.need_from_recent_nap_milli]
      .filter(Number.isFinite)
      .reduce((a, b) => a + b, 0);
    out.push(
      prune({
        date,
        source: "whoop",
        sleepMin: min(asleep),
        inBedMin: min(st.total_in_bed_time_milli),
        lightMin: min(light),
        deepMin: min(deep),
        remMin: min(rem),
        awakeMin: min(st.total_awake_time_milli),
        sleepNeedMin: needMs ? min(needMs) : null,
        sleepPerformance: s.score.sleep_performance_percentage,
        sleepEfficiency: round(s.score.sleep_efficiency_percentage, 1),
        sleepConsistency: s.score.sleep_consistency_percentage,
        respRate: round(s.score.respiratory_rate, 1),
      })
    );
  }
  for (const r of recoveries) {
    if (r.score_state !== "SCORED" || !r.score) continue;
    const date =
      cycleDates.get(String(r.cycle_id)) ??
      sleepDates.get(String(r.sleep_id)) ??
      dateAtOffset(r.created_at, fallbackOffset);
    if (!date) continue;
    out.push(
      prune({
        date,
        source: "whoop",
        recovery: r.score.recovery_score,
        rhr: r.score.resting_heart_rate,
        hrv: round(r.score.hrv_rmssd_milli, 1),
        spo2: round(r.score.spo2_percentage, 1),
        skinTempC: round(r.score.skin_temp_celsius, 2),
      })
    );
  }
  return out;
}

// ----- Merging --------------------------------------------------------------

// Body records by id; incoming replaces an existing reading with the same id.
export function mergeBody(existing, incoming) {
  const map = new Map((existing ?? []).map((r) => [r.id, r]));
  let added = 0;
  let updated = 0;
  for (const r of incoming ?? []) {
    if (!r?.id) continue;
    const prev = map.get(r.id);
    if (!prev) added++;
    else if (JSON.stringify(prev) !== JSON.stringify(r)) updated++;
    map.set(r.id, prev ? { ...prev, ...r } : r);
  }
  const list = [...map.values()].sort((a, b) => a.t - b.t);
  return { list, added, updated };
}

// Day records keyed by date; fields merge so pieces from different
// endpoints (or a file and the API) combine into one day.
export function mergeDays(existing, incoming) {
  const out = { ...(existing ?? {}) };
  let added = 0;
  for (const d of incoming ?? []) {
    if (!d?.date) continue;
    if (!out[d.date]) added++;
    out[d.date] = { ...(out[d.date] ?? {}), ...d };
  }
  return { days: out, added };
}

// Hand-entered weights plus scale weigh-ins, in the shape trend.js reads.
export function combinedWeights(weights, body) {
  const fromScale = (body ?? [])
    .filter((r) => Number.isFinite(r.weightLb) && r.weightLb > 0)
    .map((r) => ({
      id: r.id,
      date: r.date,
      at: new Date(r.t).toISOString(),
      lb: r.weightLb,
      source: r.source ?? "withings",
    }));
  return [...(weights ?? []), ...fromScale];
}

// ----- CSV import -------------------------------------------------------------

// RFC 4180-ish: quoted fields, doubled quotes, commas and newlines in quotes,
// CRLF, a leading BOM. Semicolon files (some locales) are detected.
export function parseCsv(text) {
  let s = String(text ?? "");
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  const firstLine = s.slice(0, s.indexOf("\n") === -1 ? s.length : s.indexOf("\n"));
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

// "2024-01-15 07:32:10", "2024-01-15T07:32", "1/15/2024 7:32 AM" → local ms.
export function parseLocalDateTime(str) {
  const s = String(str ?? "").trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (m) {
    const [, y, mo, d, h = 0, mi = 0, se = 0] = m;
    return new Date(+y, +mo - 1, +d, +h, +mi, +se).getTime();
  }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/.exec(s);
  if (m) {
    let [, mo, d, y, h = 0, mi = 0, se = 0, ap] = m;
    y = +y < 100 ? 2000 + +y : +y;
    h = +h;
    if (ap) {
      const pm = /p/i.test(ap);
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    }
    return new Date(y, +mo - 1, +d, h, +mi, +se).getTime();
  }
  return NaN;
}

function num(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/[^\d.,-]/g, "");
  if (!s) return null;
  // "72,5" (decimal comma) when there's no dot.
  const n = Number(s.includes(".") ? s.replace(/,/g, "") : s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function findCol(headers, ...patterns) {
  for (const p of patterns) {
    const i = headers.findIndex((h) => p.test(h));
    if (i !== -1) return i;
  }
  return -1;
}

function headerUnit(h) {
  if (/\(\s*kg\s*\)|\bkg\b/i.test(h)) return "kg";
  if (/\(\s*lbs?\s*\)|\blbs?\b|pound/i.test(h)) return "lb";
  return null;
}

// Withings "weight.csv" (Date, Weight, Fat mass, Bone mass, Muscle mass,
// Hydration, ...). `unit` overrides the header's unit when it has none.
function importWithings(headers, rows, { unit } = {}) {
  const col = {
    date: findCol(headers, /^date$/i, /date|time/i),
    weight: findCol(headers, /^weight/i, /weight/i),
    fatMass: findCol(headers, /fat mass/i),
    fatPct: findCol(headers, /fat\s*(ratio|%|percent)/i, /body fat/i),
    lean: findCol(headers, /fat[- ]?free|lean/i),
    muscle: findCol(headers, /muscle/i),
    water: findCol(headers, /hydration|water/i),
    bone: findCol(headers, /bone/i),
    visceral: findCol(headers, /visceral/i),
  };
  const headUnit = col.weight !== -1 ? headerUnit(headers[col.weight]) : null;
  const rowsOut = [];
  let skipped = 0;
  const weights = [];
  for (const r of rows) {
    const t = parseLocalDateTime(r[col.date]);
    const w = col.weight !== -1 ? num(r[col.weight]) : null;
    if (!Number.isFinite(t) || !(w > 0)) {
      skipped++;
      continue;
    }
    weights.push(w);
    rowsOut.push({ t, r });
  }
  // No unit in the header: a guess the preview lets the owner flip.
  const sorted = [...weights].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const guessed = median > 135 ? "lb" : "kg";
  const u = headUnit ?? unit ?? guessed;
  const toKg = (v) => (v == null ? null : u === "lb" ? v / KG_TO_LB : v);
  const records = rowsOut.map(({ t, r }) => {
    const get = (k) => (col[k] === -1 ? null : num(r[col[k]]));
    return finishBody({
      t,
      date: localDate(t),
      weightKg: toKg(get("weight")),
      fatKg: toKg(get("fatMass")),
      fatPct: get("fatPct"),
      leanKg: toKg(get("lean")),
      muscleKg: toKg(get("muscle")),
      waterKg: toKg(get("water")),
      boneKg: toKg(get("bone")),
      visceralFat: get("visceral"),
    });
  });
  return { kind: "withings", unit: u, unitKnown: !!headUnit, records, skipped };
}

// WHOOP "physiological_cycles.csv" from the app's data export.
function importWhoop(headers, rows) {
  const c = (...p) => findCol(headers, ...p);
  const col = {
    start: c(/cycle start/i),
    tz: c(/timezone/i),
    wake: c(/wake onset/i),
    recovery: c(/recovery score/i),
    rhr: c(/resting heart rate/i),
    hrv: c(/heart rate variability/i),
    skin: c(/skin temp/i),
    spo2: c(/blood oxygen|spo2/i),
    strain: c(/day strain|^strain/i),
    kcal: c(/energy burned|calories/i),
    maxHr: c(/max hr/i),
    avgHr: c(/average hr/i),
    perf: c(/sleep performance/i),
    resp: c(/respiratory rate/i),
    asleep: c(/asleep duration/i),
    inBed: c(/in bed duration/i),
    light: c(/light sleep/i),
    deep: c(/deep|sws/i),
    rem: c(/rem duration|^rem/i),
    awake: c(/awake duration/i),
    need: c(/sleep need/i),
    eff: c(/sleep efficiency/i),
    cons: c(/sleep consistency/i),
  };
  const records = [];
  let skipped = 0;
  for (const r of rows) {
    const get = (k) => (col[k] === -1 ? null : num(r[col[k]]));
    const wakeMs = col.wake !== -1 ? parseLocalDateTime(r[col.wake]) : NaN;
    const startMs = col.start !== -1 ? parseLocalDateTime(r[col.start]) : NaN;
    // Wake time names the day; with no sleep logged, cycle start + 12 h.
    const date = Number.isFinite(wakeMs)
      ? localDate(wakeMs)
      : Number.isFinite(startMs)
        ? localDate(startMs + 12 * 3600000)
        : null;
    if (!date) {
      skipped++;
      continue;
    }
    const rec = prune({
      date,
      source: "whoop",
      recovery: get("recovery"),
      rhr: get("rhr"),
      hrv: get("hrv"),
      spo2: get("spo2"),
      skinTempC: get("skin"),
      strain: get("strain"),
      kcal: get("kcal"),
      avgHr: get("avgHr"),
      maxHr: get("maxHr"),
      sleepMin: get("asleep"),
      inBedMin: get("inBed"),
      lightMin: get("light"),
      deepMin: get("deep"),
      remMin: get("rem"),
      awakeMin: get("awake"),
      sleepNeedMin: get("need"),
      sleepPerformance: get("perf"),
      sleepEfficiency: get("eff"),
      sleepConsistency: get("cons"),
      respRate: get("resp"),
    });
    if (Object.keys(rec).length <= 2) {
      skipped++;
      continue;
    }
    records.push(rec);
  }
  return { kind: "whoop", records, skipped };
}

// Work out what a file is and read it. Returns
//   { kind: "withings" | "whoop", records, skipped, unit?, unitKnown? }
// or { kind: null, error }.
export function importCsv(text, opts = {}) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { kind: null, error: "That file is empty or isn't a CSV." };
  const headers = rows[0].map((h) => h.trim());
  const body = rows.slice(1);
  const has = (re) => headers.some((h) => re.test(h));
  if (has(/recovery score/i) || (has(/cycle start/i) && has(/strain/i))) return importWhoop(headers, body);
  if (has(/weight/i) && has(/date|time/i)) return importWithings(headers, body, opts);
  return {
    kind: null,
    error:
      "This doesn't look like a Withings weight file or a WHOOP cycles file. Use weight.csv from a Withings export or physiological_cycles.csv from a WHOOP export.",
  };
}

// ----- Summaries for screens ------------------------------------------------

// Sorted day records with a given field, oldest first.
export function daySeries(days, field) {
  return Object.values(days ?? {})
    .filter((d) => Number.isFinite(d?.[field]))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// Mean of a field over the `n` days ending at `endDate` (inclusive).
export function meanOver(days, field, endDate, n, addDaysFn) {
  const start = addDaysFn(endDate, -(n - 1));
  const vals = daySeries(days, field)
    .filter((d) => d.date >= start && d.date <= endDate)
    .map((d) => d[field]);
  if (!vals.length) return null;
  return { mean: vals.reduce((a, b) => a + b, 0) / vals.length, n: vals.length };
}

export function minutesText(m) {
  if (!Number.isFinite(m)) return "–";
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h}h ${String(r).padStart(2, "0")}m` : `${r}m`;
}

// 7-day trailing mean for each day that has a reading (needs 3+ in the window).
export function rollingMean(points, windowDays = 7) {
  return points.map((p, i) => {
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0 && p.day - points[j].day < windowDays; j--) {
      sum += points[j].y;
      n++;
    }
    return n >= 3 ? { x: p.day, y: sum / n } : null;
  }).filter(Boolean);
}

// How a day metric looks the day after a dose compared with other days.
// `doseDates`: "yyyy-mm-dd" of logged doses. Only days within `maxGap` of a
// dose count, so a long break doesn't pose as "other days".
// Returns null until there are at least `minDoses` doses with a reading the
// day after.
export function afterDoseComparison(days, field, doseDates, { minDoses = 4, maxGap = 7, addDaysFn } = {}) {
  const doses = [...new Set(doseDates)].sort();
  if (doses.length < minDoses) return null;
  const doseSet = new Set(doses);
  const after = [];
  const other = [];
  for (const d of daySeries(days, field)) {
    const prev = addDaysFn(d.date, -1);
    if (doseSet.has(prev)) {
      after.push(d[field]);
      continue;
    }
    // Days since the most recent dose (skip the dose day itself and long gaps).
    let gap = null;
    for (let k = 0; k <= maxGap; k++) {
      if (doseSet.has(addDaysFn(d.date, -k))) {
        gap = k;
        break;
      }
    }
    if (gap != null && gap >= 2) other.push(d[field]);
  }
  if (after.length < minDoses || other.length < minDoses) return null;
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { after: mean(after), other: mean(other), nAfter: after.length, nOther: other.length };
}
