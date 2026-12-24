// Starts FGO's sync from the app (the Updates page's Sync): records the run (fgo_sync_runs) and starts
// the hub's GitLab pipeline (.gitlab-ci.yml), which runs `npm run sync only=<numbers>` in
// modules/fgo with the project's secret key, kept in GitLab, never in the app. The run writes its
// progress and result to its row (modules/fgo/scripts/sync-run.mjs); the app watches it.
//
// Called signed in (the hub's session: sign-ups are off, so it's my account) with
// { numbers?: number[] }: the servants' numbers; none, everything Atlas changed since the last full
// sync. One run at a time.
//
// Deploy, from the hub's folder: `npx supabase functions deploy fgo-sync --use-api`.
// Secrets (`npx supabase secrets set ...`):
//   GITLAB_TRIGGER_TOKEN  a pipeline trigger token of the rae-hub repository (Settings → CI/CD →
//                         Pipeline trigger tokens)
//   GITLAB_PROJECT        optional: the repository, "Reavir/rae-hub" if not set
//   GITLAB_REF            optional: the branch the pipeline runs on, "main" if not set
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "@supabase/supabase-js";

/** As many as the sync reads one by one (scripts/sync-atlas.mjs, BULK_FROM); more: a full sync. */
const MOST = 40;
/** A run queued or running for longer than this is taken as stuck: another may start. */
const STUCK_MS = 30 * 60 * 1000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

function env(name: string, fallback?: string): string {
  const value = Deno.env.get(name) ?? fallback;
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST") return reply({ error: "POST only" }, 405);

  const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return reply({ error: "Not signed in" }, 401);

  const body = await request.json().catch(() => ({})) as { numbers?: unknown };
  const given = Array.isArray(body.numbers) ? body.numbers : [];
  const numbers = [...new Set(given.map(Number))].filter(n => Number.isInteger(n) && n > 0 && n < 100000).sort((a, b) => a - b);
  if (numbers.length !== given.length && given.length) return reply({ error: "Servant numbers only" }, 400);
  if (numbers.length > MOST) return reply({ error: `At most ${MOST} servants at once; none for everything new` }, 400);

  const since = new Date(Date.now() - STUCK_MS).toISOString();
  const { data: busy, error: busyError } = await supabase.from("fgo_sync_runs").select("id")
    .in("status", ["queued", "running"]).gte("created_at", since).limit(1);
  if (busyError) return reply({ error: busyError.message }, 500);
  if (busy.length) return reply({ error: "A sync is already running" }, 409);

  const { data: run, error } = await supabase.from("fgo_sync_runs")
    .insert({ requested_by: user.id, numbers: numbers.length ? numbers : null }).select().single();
  if (error) return reply({ error: error.message }, 500);

  const form = new FormData();
  form.set("token", env("GITLAB_TRIGGER_TOKEN"));
  form.set("ref", env("GITLAB_REF", "main"));
  form.set("variables[FGO_SYNC_RUN]", String(run.id));
  form.set("variables[FGO_SYNC_ONLY]", numbers.join(","));
  const project = encodeURIComponent(env("GITLAB_PROJECT", "Reavir/rae-hub"));
  const response = await fetch(`https://gitlab.com/api/v4/projects/${project}/trigger/pipeline`, { method: "POST", body: form });
  if (!response.ok) {
    const summary = `GitLab didn't start it (${response.status}): ${(await response.text()).slice(0, 300)}`;
    await supabase.from("fgo_sync_runs").update({ status: "failed", summary, finished_at: new Date().toISOString() }).eq("id", run.id);
    return reply({ error: summary }, 502);
  }
  const pipeline = await response.json() as { web_url?: string };
  const { data: started } = await supabase.from("fgo_sync_runs").update({ pipeline_url: pipeline.web_url ?? null }).eq("id", run.id).select().single();
  return reply(started ?? run);
});
