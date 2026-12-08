// Web Push encryption and VAPID, checked against RFC 8291's worked example
// and by decrypting the way a browser would.
import { describe, expect, it } from "vitest";
import { b64urlDecode, b64urlEncode, encryptPayload, sendPush, vapidHeader } from "../src/webpush.js";

import { RFC, decrypt } from "./pushHelpers.js";

const enc = new TextEncoder();

async function makeKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKey: b64urlEncode(pub), privateKey: jwk.d, verifyKey: pair.publicKey };
}

describe("Web Push encryption (RFC 8291)", () => {
  const sub = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: RFC.uaPublic, auth: RFC.auth } };

  it("matches the RFC's example byte for byte", async () => {
    const body = await encryptPayload(sub, RFC.plaintext, { salt: RFC.salt, asPublic: RFC.asPublic, asPrivate: RFC.asPrivate });
    expect(b64urlEncode(body)).toBe(RFC.body);
  });

  it("decrypts the RFC's example the way a browser would", async () => {
    expect(await decrypt(b64urlDecode(RFC.body), RFC.uaPublic, RFC.uaPrivate, RFC.auth)).toBe(RFC.plaintext);
  });

  it("uses a fresh salt and key each time, and still decrypts", async () => {
    const a = await encryptPayload(sub, '{"title":"This morning"}');
    const b = await encryptPayload(sub, '{"title":"This morning"}');
    expect(b64urlEncode(a)).not.toBe(b64urlEncode(b));
    expect(await decrypt(a, RFC.uaPublic, RFC.uaPrivate, RFC.auth)).toBe('{"title":"This morning"}');
  });

  it("refuses broken subscription keys", async () => {
    await expect(encryptPayload({ keys: { p256dh: "AAAA", auth: RFC.auth } }, "x")).rejects.toThrow(/keys/);
  });
});

describe("VAPID (RFC 8292)", () => {
  it("signs a JWT for the push service's origin that the public key verifies", async () => {
    const keys = await makeKeys();
    const now = Date.parse("2026-12-07T13:00:00Z");
    const h = await vapidHeader("https://web.push.apple.com/QGuQ/abc?x=1", { ...keys, subject: "https://peptides.example.workers.dev", now });
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
    expect(m).not.toBeNull();
    expect(m[4]).toBe(keys.publicKey);
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(m[1])))).toEqual({ typ: "JWT", alg: "ES256" });
    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(m[2])));
    expect(claims).toEqual({ aud: "https://web.push.apple.com", exp: now / 1000 + 12 * 3600, sub: "https://peptides.example.workers.dev" });
    const sig = b64urlDecode(m[3]);
    expect(sig.length).toBe(64); // raw r||s, as JWS wants
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.verifyKey, sig, enc.encode(`${m[1]}.${m[2]}`));
    expect(ok).toBe(true);
  });

  it("posts an encrypted body with the right headers and spots expired subscriptions", async () => {
    const keys = await makeKeys();
    const calls = [];
    const fake = (status) => async (url, init) => {
      calls.push({ url, init });
      return new Response(null, { status });
    };
    const sub = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: RFC.uaPublic, auth: RFC.auth } };
    const vapid = { ...keys, subject: "https://w.example" };
    expect(await sendPush(sub, { title: "Hi" }, { vapid, fetch: fake(201) })).toEqual({ ok: true, status: 201, gone: false });
    const { init } = calls[0];
    expect(init.headers["Content-Encoding"]).toBe("aes128gcm");
    expect(init.headers.TTL).toBe("21600");
    expect(init.headers.Authorization).toMatch(/^vapid t=/);
    expect(JSON.parse(await decrypt(init.body, RFC.uaPublic, RFC.uaPrivate, RFC.auth))).toEqual({ title: "Hi" });
    expect((await sendPush(sub, { title: "Hi" }, { vapid, fetch: fake(410) })).gone).toBe(true);
  });
});
