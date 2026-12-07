// Withings and WHOOP API clients. `fetchImpl` is passed in so tests can
// answer with canned responses.

import { WITHINGS_MEASTYPES } from "../../src/lib/wearables.js";

export const WITHINGS = {
  authorize: "https://account.withings.com/oauth2_user/authorize2",
  token: "https://wbsapi.withings.net/v2/oauth2",
  measure: "https://wbsapi.withings.net/measure",
  notify: "https://wbsapi.withings.net/notify",
  scope: "user.metrics",
};

export const WHOOP = {
  authorize: "https://api.prod.whoop.com/oauth/oauth2/auth",
  token: "https://api.prod.whoop.com/oauth/oauth2/token",
  api: "https://api.prod.whoop.com/developer",
  scope: "offline read:recovery read:cycles read:sleep read:workout read:profile read:body_measurement",
};

export const PROVIDERS = ["withings", "whoop"];

export function redirectUri(env, provider) {
  return `${String(env.WORKER_URL).replace(/\/$/, "")}/oauth/${provider}/callback`;
}

export function authorizeUrl(env, provider, state) {
  const p = provider === "withings" ? WITHINGS : WHOOP;
  const id = provider === "withings" ? env.WITHINGS_CLIENT_ID : env.WHOOP_CLIENT_ID;
  const q = new URLSearchParams({
    response_type: "code",
    client_id: id,
    redirect_uri: redirectUri(env, provider),
    scope: p.scope,
    state,
  });
  return `${p.authorize}?${q}`;
}

function form(obj) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(obj).toString(),
  };
}

export class ProviderError extends Error {
  constructor(message, { status, auth } = {}) {
    super(message);
    this.status = status;
    this.auth = !!auth; // true when the owner has to reconnect
  }
}

// ----- Tokens ---------------------------------------------------------------
// Both return { accessToken, refreshToken, expiresIn (s), userId, scope }.

async function withingsToken(env, params, fetchImpl) {
  const res = await fetchImpl(
    WITHINGS.token,
    form({
      action: "requesttoken",
      client_id: env.WITHINGS_CLIENT_ID,
      client_secret: env.WITHINGS_CLIENT_SECRET,
      ...params,
    })
  );
  const json = await res.json().catch(() => null);
  if (!json || json.status !== 0 || !json.body?.access_token) {
    throw new ProviderError(`Withings token request failed (status ${json?.status ?? res.status})`, {
      status: json?.status ?? res.status,
      auth: true,
    });
  }
  const b = json.body;
  return {
    accessToken: b.access_token,
    refreshToken: b.refresh_token,
    expiresIn: Number(b.expires_in ?? 10800),
    userId: b.userid != null ? String(b.userid) : null,
    scope: b.scope ?? null,
  };
}

async function whoopToken(env, params, fetchImpl) {
  const res = await fetchImpl(
    WHOOP.token,
    form({ client_id: env.WHOOP_CLIENT_ID, client_secret: env.WHOOP_CLIENT_SECRET, ...params })
  );
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.access_token) {
    throw new ProviderError(`WHOOP token request failed (${res.status})`, {
      status: res.status,
      auth: res.status === 400 || res.status === 401,
    });
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresIn: Number(json.expires_in ?? 3600),
    userId: null,
    scope: json.scope ?? null,
  };
}

export function exchangeCode(env, provider, code, fetchImpl) {
  const redirect_uri = redirectUri(env, provider);
  return provider === "withings"
    ? withingsToken(env, { grant_type: "authorization_code", code, redirect_uri }, fetchImpl)
    : whoopToken(env, { grant_type: "authorization_code", code, redirect_uri }, fetchImpl);
}

// Both services hand out a new refresh token on every refresh and retire
// the old one, so the result must be saved before anything else happens.
export function refreshTokens(env, provider, refreshToken, fetchImpl) {
  return provider === "withings"
    ? withingsToken(env, { grant_type: "refresh_token", refresh_token: refreshToken }, fetchImpl)
    : whoopToken(env, { grant_type: "refresh_token", refresh_token: refreshToken, scope: "offline" }, fetchImpl);
}

// ----- Withings data ----------------------------------------------------------

// Every measurement group changed since `lastupdate` (unix seconds),
// following `more` / `offset` pages. Returns { body: merged, updatetime }.
export async function withingsMeasures(accessToken, lastupdate, fetchImpl) {
  const groups = [];
  let offset = null;
  let timezone = null;
  let updatetime = null;
  for (let page = 0; page < 50; page++) {
    const params = { action: "getmeas", meastypes: WITHINGS_MEASTYPES, lastupdate: String(lastupdate ?? 0) };
    if (offset != null) params.offset = String(offset);
    const res = await fetchImpl(WITHINGS.measure, {
      ...form(params),
      headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Bearer ${accessToken}` },
    });
    const json = await res.json().catch(() => null);
    if (!json || json.status !== 0) {
      const status = json?.status ?? res.status;
      throw new ProviderError(`Withings getmeas failed (status ${status})`, { status, auth: status === 401 });
    }
    groups.push(...(json.body?.measuregrps ?? []));
    timezone = json.body?.timezone ?? timezone;
    updatetime = json.body?.updatetime ?? updatetime;
    if (json.body?.more && json.body?.offset != null) offset = json.body.offset;
    else break;
  }
  return { body: { measuregrps: groups, timezone }, updatetime };
}

// Ask Withings to call us when new weigh-ins arrive (appli 1 = weight).
export async function withingsSubscribe(accessToken, callbackurl, fetchImpl) {
  const res = await fetchImpl(WITHINGS.notify, {
    ...form({ action: "subscribe", callbackurl, appli: "1" }),
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Bearer ${accessToken}` },
  });
  const json = await res.json().catch(() => null);
  // 294 = already subscribed with this URL.
  return json?.status === 0 || json?.status === 294;
}

// ----- WHOOP data ---------------------------------------------------------------

// One paginated v2 collection between two instants.
export async function whoopCollection(accessToken, path, { start, end }, fetchImpl) {
  const records = [];
  let nextToken = null;
  for (let page = 0; page < 40; page++) {
    const q = new URLSearchParams({ limit: "25", start, end });
    if (nextToken) q.set("nextToken", nextToken);
    const res = await fetchImpl(`${WHOOP.api}${path}?${q}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new ProviderError(`WHOOP ${path} failed (${res.status})`, { status: res.status, auth: res.status === 401 });
    }
    const json = await res.json();
    records.push(...(json.records ?? []));
    nextToken = json.next_token ?? json.nextToken ?? null;
    if (!nextToken) break;
  }
  return records;
}

export async function whoopAll(accessToken, range, fetchImpl) {
  const [cycles, sleeps, recoveries] = await Promise.all([
    whoopCollection(accessToken, "/v2/cycle", range, fetchImpl),
    whoopCollection(accessToken, "/v2/activity/sleep", range, fetchImpl),
    whoopCollection(accessToken, "/v2/recovery", range, fetchImpl),
  ]);
  return { cycles, sleeps, recoveries };
}
