// The app side of the optional AI (Phase 4). Requests go to the owner's own
// Worker, which holds the Anthropic key; nothing secret is in the app.

import { workerBase } from "./sync.js";

async function post(conn, route, body, { signal } = {}) {
  const base = workerBase(conn?.url);
  if (!base || !conn?.key) throw new Error("Connect your Worker in Settings first.");
  let res;
  try {
    res = await fetch(`${base}/api/ai/${route}`, {
      method: "POST",
      signal,
      headers: { Authorization: `Bearer ${conn.key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error(navigator.onLine === false ? "You're offline." : "Couldn't reach your Worker.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `The Worker answered ${res.status}.`);
  return data;
}

export const aiAvailable = (conn) => !!(conn?.ai && workerBase(conn?.url) && conn?.key);
export const aiCard = (conn, items, opts) => post(conn, "card", { items }, opts);
export const aiMeal = (conn, { text, image }, opts) => post(conn, "meal", { text, image }, opts);
export const aiChat = (conn, messages, snapshot, opts) => post(conn, "chat", { messages, snapshot }, opts);

// Shrink a photo to at most `max` px on its long side, as base64 JPEG.
export async function photoForAi(file, max = 1280) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.82);
  return { media_type: "image/jpeg", data: url.slice(url.indexOf(",") + 1), preview: url };
}
