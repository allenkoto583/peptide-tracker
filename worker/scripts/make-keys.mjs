// Prints fresh random values for APP_KEY, TOKEN_KEY and WEBHOOK_SECRET.
// Nothing is saved; copy each into `npx wrangler secret put NAME` when asked.
import { randomBytes } from "node:crypto";

const urlSafe = (n) => randomBytes(n).toString("base64url");
console.log("APP_KEY        " + urlSafe(32));
console.log("TOKEN_KEY      " + randomBytes(32).toString("base64"));
console.log("WEBHOOK_SECRET " + urlSafe(24));
console.log("\nKeep APP_KEY somewhere safe: you'll paste it into the app's Settings.");
