// "Rae Hub has been updated": a push notification to every device with notifications on, sent once
// after each deploy of the hub (scripts/announce-deploy.mjs), so the app gets reopened
// and loads the new version. Tapping it opens the hub.
//
// Deploy, from the hub's folder: `npx supabase functions deploy announce-update --use-api --no-verify-jwt`.
// Secrets (`npx supabase secrets set ...`; the project's, shared with the calendar's functions):
//   DEPLOY_NOTIFY_SECRET  shared with the hub's deploy; other callers are refused
//   VAPID_*               the Web Push keys, already set for the calendar's server job
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
//
// Sending is the same as the calendar's server job (modules/calendar/supabase/functions/tick);
// they can share it once the calendar's backend moves here.
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));

const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

/** A device that's off for longer misses it: by then it has the new version anyway. */
const TTL_SECONDS = 24 * 60 * 60;
/** One update notification on a device at a time; a newer deploy's replaces it. */
const TAG = "app-update";

interface Subscription {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

Deno.serve(async (request) => {
  if (request.method !== "POST" || request.headers.get("x-deploy-secret") !== env("DEPLOY_NOTIFY_SECRET")) {
    return new Response("Forbidden", { status: 403 });
  }

  // What changed, if the deploy says (its latest commit's subject); kept short for a notification.
  const { summary } = await request.json().catch(() => ({})) as { summary?: unknown };
  const what = typeof summary === "string" ? summary.trim().slice(0, 120) : "";
  const body = what ? `${what}\nReopen the app to get it.` : "Reopen the app to get the new version.";
  const payload = JSON.stringify({ title: "Rae Hub has been updated", body, tag: TAG, url: "/" });

  const { data, error } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let pushed = 0;
  let failed = 0;
  const gone: number[] = [];
  await Promise.all(((data ?? []) as Subscription[]).map(async subscription => {
    try {
      const details = webpush.generateRequestDetails(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        payload,
        { TTL: TTL_SECONDS, urgency: "normal", topic: TAG },
      );
      const response = await fetch(details.endpoint, {
        method: details.method,
        headers: details.headers as Record<string, string>,
        body: new Uint8Array(details.body),
      });
      if (response.ok) pushed++;
      else if (response.status === 404 || response.status === 410) gone.push(subscription.id);
      else {
        failed++;
        console.error(`Push to subscription ${subscription.id} failed: ${response.status} ${await response.text()}`);
      }
    } catch (e) {
      failed++;
      console.error(`Push to subscription ${subscription.id} failed: ${e instanceof Error ? e.message : e}`);
    }
  }));

  // The browser dropped these (app removed, permission revoked).
  if (gone.length > 0) await supabase.from("push_subscriptions").delete().in("id", gone);

  return Response.json({ pushed, failed, removed: gone.length });
});
