// After a deploy: asks the server (the hub's Supabase function, supabase/functions/announce-update)
// to send "Rae Hub has been updated" to every device with notifications on, with the latest
// commit's subject as what's new. Run by `npm run deploy` and by Cloudflare's deploy command (README.md,
// "Hosting (Cloudflare)").
//
// Needs VITE_SUPABASE_URL (the build has it already) and DEPLOY_NOTIFY_SECRET. Without the secret
// it does nothing, and a failure is only reported: the deploy itself has already succeeded.
import { execSync } from "node:child_process";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const secret = process.env.DEPLOY_NOTIFY_SECRET;

if (!supabaseUrl || !secret) {
  console.log("announce-deploy: VITE_SUPABASE_URL or DEPLOY_NOTIFY_SECRET not set, no notification sent.");
  process.exit(0);
}

let summary = "";
try {
  summary = execSync("git log -1 --format=%s", { encoding: "utf8" }).trim();
} catch {
  // Not a Git checkout: the notification goes without it.
}

try {
  const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/announce-update`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-deploy-secret": secret },
    body: JSON.stringify({ summary }),
  });
  const text = await response.text();
  console.log(`announce-deploy: ${response.status} ${text}`);
} catch (error) {
  console.warn(`announce-deploy: couldn't reach the server: ${error instanceof Error ? error.message : error}`);
}
