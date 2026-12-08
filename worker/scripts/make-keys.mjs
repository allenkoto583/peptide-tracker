// Prints fresh random values for the Worker's secrets. Nothing is saved;
// copy each one where the README says.
//   node scripts/make-keys.mjs        APP_KEY, TOKEN_KEY, WEBHOOK_SECRET
//   node scripts/make-keys.mjs push   the morning push key pair (VAPID)
import { randomBytes, webcrypto } from "node:crypto";

const urlSafe = (n) => randomBytes(n).toString("base64url");

if (process.argv[2] === "push") {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = Buffer.from(await webcrypto.subtle.exportKey("raw", pair.publicKey)).toString("base64url");
  const priv = (await webcrypto.subtle.exportKey("jwk", pair.privateKey)).d;
  console.log("VAPID_PUBLIC_KEY  " + pub);
  console.log("VAPID_PRIVATE_KEY " + priv);
  console.log("\nThe public key goes in wrangler.toml under [vars]; the private key with");
  console.log("`npx wrangler secret put VAPID_PRIVATE_KEY`. Make them once: a new pair");
  console.log("means turning the morning push off and on again in the app.");
} else {
  console.log("APP_KEY        " + urlSafe(32));
  console.log("TOKEN_KEY      " + randomBytes(32).toString("base64"));
  console.log("WEBHOOK_SECRET " + urlSafe(24));
  console.log("\nKeep APP_KEY somewhere safe: you'll paste it into the app's Settings.");
}
