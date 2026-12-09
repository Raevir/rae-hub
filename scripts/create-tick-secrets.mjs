// Creates the secrets for the `tick` Edge Function (supabase/functions/tick):
//
//   npm run secrets:tick -- --subject mailto:<your email>
//
// Writes supabase/.env.functions (git-ignored) with:
//   TICK_SECRET                          shared secret between pg_cron and the function
//   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY Web Push keys (P-256, base64url, as web-push expects)
//   VAPID_SUBJECT                        contact address for push services
// and prints the commands that upload them.
//
// Keep the file: changing the VAPID keys later makes every device's notification subscription
// invalid (each device would have to enable notifications again). It refuses to overwrite an
// existing file unless --force is given.

import { createECDH, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outFile = join(root, "supabase", ".env.functions");

const args = process.argv.slice(2);
const subjectArg = args.indexOf("--subject");
const subject = subjectArg >= 0 ? args[subjectArg + 1] : undefined;
if (!subject || !/^(mailto:|https:\/\/)/.test(subject)) {
  console.error("Pass a contact address for push services: --subject mailto:<your email>");
  process.exit(1);
}
if (existsSync(outFile) && !args.includes("--force")) {
  console.error(`${relative(root, outFile)} already exists. Re-creating it changes the VAPID keys, so every`);
  console.error("device would have to enable notifications again. Pass --force if that is what you want.");
  process.exit(1);
}

const keys = createECDH("prime256v1");
keys.generateKeys();
const tickSecret = randomBytes(32).toString("base64url");
const vapidPublicKey = keys.getPublicKey().toString("base64url"); // 65-byte uncompressed point
// Node drops leading zero bytes; web-push wants exactly 32.
const vapidPrivateKey = Buffer.concat([Buffer.alloc(32), keys.getPrivateKey()]).subarray(-32).toString("base64url");

writeFileSync(outFile, [
  "# Secrets for the tick Edge Function. Created by scripts/create-tick-secrets.mjs.",
  "# Upload with: npx supabase secrets set --env-file supabase/.env.functions",
  `TICK_SECRET=${tickSecret}`,
  `VAPID_PUBLIC_KEY=${vapidPublicKey}`,
  `VAPID_PRIVATE_KEY=${vapidPrivateKey}`,
  `VAPID_SUBJECT=${subject}`,
  "",
].join("\n"));

const envFile = join(root, ".env");
const projectUrl = existsSync(envFile)
  ? /^VITE_SUPABASE_URL=(.*)$/m.exec(readFileSync(envFile, "utf8"))?.[1]?.trim()
  : undefined;

console.log(`Wrote ${relative(root, outFile)}.

Next steps:

1. Upload the function's secrets:
     npx supabase secrets set --env-file supabase/.env.functions

2. In the dashboard's SQL Editor, store the values pg_cron needs (run once):
     select vault.create_secret('${projectUrl || "https://<project-ref>.supabase.co"}', 'project_url');
     select vault.create_secret('${tickSecret}', 'tick_secret');

3. Add the public key to .env for the app (used in Phase 5):
     VITE_VAPID_PUBLIC_KEY=${vapidPublicKey}
`);
