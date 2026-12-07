// AI endpoints (Phase 4). Filled in later; until then every route says so.
import { json } from "./index.js";

export async function handleAi() {
  return json({ error: "AI isn't set up on this Worker yet." }, 404);
}
