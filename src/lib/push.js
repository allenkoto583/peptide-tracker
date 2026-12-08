// The phone side of the morning push (Phase 5): ask for notification
// permission, sign this phone up with the owner's Worker, and keep the
// Worker's copy of the next mornings' lines current.

import { call } from "./sync.js";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// An iPhone shows web notifications only for an app opened from its Home
// Screen icon (iOS 16.4 and later).
export function isHomeScreenApp() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

export const permission = () => (pushSupported() ? Notification.permission : "unsupported");

function keyBytes(b64url) {
  const s = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const sameKey = (sub, publicKey) => {
  const k = sub?.options?.applicationServerKey;
  if (!k) return true; // can't tell; keep it
  const a = new Uint8Array(k);
  const b = keyBytes(publicKey);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

export const pushKey = (conn, opts) => call(conn, "/api/push/key", opts); // → { publicKey, ready }

export function localTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

// Must start from a tap: iOS only asks for permission in response to one.
// `publicKey` is fetched beforehand so nothing slow happens first.
export async function turnOn(conn, publicKey, time) {
  const result = await Notification.requestPermission();
  if (result !== "granted") {
    throw new Error(
      result === "denied"
        ? "Notifications are off for Peptides. Turn them on in the iPhone's Settings → Notifications → Peptides, then try again."
        : "Notifications weren't allowed. Tap Turn on again to choose Allow."
    );
  }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, publicKey)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  return signUp(conn, sub, time);
}

async function signUp(conn, sub, time) {
  const res = await call(conn, "/api/push/subscribe", {
    method: "POST",
    body: { subscription: sub.toJSON(), time, tz: localTimeZone() },
  });
  return { endpoint: sub.endpoint, time: res.time, tz: res.tz };
}

// A new time (or a new time zone) for the same phone.
export async function changeTime(conn, time) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) throw new Error("This phone isn't signed up any more. Turn the morning push off and on again.");
  return signUp(conn, sub, time);
}

export async function turnOff(conn, endpoint) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  const ep = sub?.endpoint ?? endpoint;
  await sub?.unsubscribe().catch(() => {});
  if (ep) await call(conn, "/api/push/unsubscribe", { method: "POST", body: { endpoint: ep } }).catch(() => {});
}

export const sendTest = (conn, endpoint) => call(conn, "/api/push/test", { method: "POST", body: { endpoint } });

export const uploadDays = (conn, days) => call(conn, "/api/push/summary", { method: "POST", body: { days } });
