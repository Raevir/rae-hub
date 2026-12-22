// The once-a-minute server job, called by pg_cron (migration 20261204110100_schedule_tick.sql).
// It replaces the desktop app's background jobs (src-tauri/src/scheduler.rs):
//   1. creates the next occurrence of recurring tasks whose new period has started;
//   2. sends due-soon reminders (24 h, 12 h, 6-1 h before the due time, or only the later ones: a
//      category's reminder_hours);
// none for the tasks of a game turned off in the hub's settings (`genre_hidden`, migration
// 20261222200000_hub_games.sql): their next occurrences are still created, without a notification.
// and delivers notifications for both as Web Push to every device the user enabled, and over
// Realtime to the desktop app (private channel `notifications:<user id>`, see
// src/components/features/DesktopNotifications.tsx).
//
// Secrets (`npx supabase secrets set ...`, see docs/supabase-migration.md):
//   TICK_SECRET        shared with pg_cron (Vault `tick_secret`); other callers are refused
//   VAPID_PUBLIC_KEY   \
//   VAPID_PRIVATE_KEY   } Web Push keys, from `npx web-push generate-vapid-keys`
//   VAPID_SUBJECT      /  mailto: address push services can contact
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { planSuccessors, RecurringTaskRow, timeZoneOf } from "./recurrences.ts";
import { PushMessage, reminderMessages, ReminderRow, successorMessage } from "./messages.ts";

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));

// The service role bypasses Row Level Security: the job works across all users.
const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

Deno.serve(async (request) => {
  if (request.headers.get("x-tick-secret") !== env("TICK_SECRET")) {
    return new Response("Forbidden", { status: 403 });
  }

  const now = new Date();
  const messages: PushMessage[] = [];
  const errors: string[] = [];
  let created = 0;

  // Recurring tasks first, so a new occurrence that is already close to its due time gets its
  // reminder in the same run.
  try {
    const result = await createRecurringTasks(now);
    created = result.created;
    messages.push(...result.messages);
  } catch (e) {
    errors.push(`recurring tasks: ${e instanceof Error ? e.message : e}`);
  }

  let reminded = 0;
  try {
    const result = await claimReminders(now);
    reminded = result.reminded;
    messages.push(...result.messages);
  } catch (e) {
    errors.push(`reminders: ${e instanceof Error ? e.message : e}`);
  }

  const [push, desktop] = await Promise.all([sendPushes(messages), broadcastToDesktop(messages)]);

  for (const error of errors) console.error(error);
  return Response.json({ created, reminded, ...push, ...desktop, errors }, { status: errors.length ? 500 : 200 });
});

/**
 * Sends each message to the user's private Realtime channel, where the desktop app (if running)
 * shows it as a native notification. Only that user may listen (migration
 * 20261205090000_desktop_notifications.sql).
 */
async function broadcastToDesktop(messages: PushMessage[]) {
  let broadcast = 0;
  let broadcastFailed = 0;
  await Promise.all(messages.map(async message => {
    const channel = supabase.channel(`notifications:${message.userId}`, { config: { private: true } });
    try {
      const result = await channel.httpSend("notification", {
        title: message.title,
        body: message.body,
        tag: message.tag,
      });
      if (result.success) {
        broadcast++;
      } else {
        broadcastFailed++;
        console.error(`Desktop broadcast failed: ${result.status} ${result.error}`);
      }
    } catch (e) {
      broadcastFailed++;
      console.error(`Desktop broadcast failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      await supabase.removeChannel(channel);
    }
  }));
  return { broadcast, broadcastFailed };
}

async function loadTimeZones(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from("settings").select("user_id, timezone");
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map(row => [row.user_id as string, row.timezone as string]));
}

async function createRecurringTasks(now: Date) {
  const { data, error } = await supabase
    .from("tasks")
    .select("id, user_id, title, created_at, due_datetime, recurrence_type, recurrence_value, genre_hidden, genre:task_genres(name), category:task_categories(reminder_hours)")
    .not("recurrence_type", "is", null);
  if (error) throw new Error(error.message);
  const quiet = new Set((data as { id: number; genre_hidden: boolean }[]).filter(t => t.genre_hidden).map(t => t.id));

  const timeZones = await loadTimeZones();
  const plans = planSuccessors(data as unknown as RecurringTaskRow[], timeZones, now);

  const messages: PushMessage[] = [];
  let created = 0;
  for (const plan of plans) {
    const { data: newId, error } = await supabase.rpc("create_recurring_successor", {
      p_task_id: plan.taskId,
      p_expected_created_at: plan.expectedCreatedAt,
      p_created_at: plan.createdAt,
      p_due_datetime: plan.dueDatetime,
    });
    if (error) throw new Error(`task ${plan.taskId}: ${error.message}`);
    // null: the task changed or another run created it; the next run looks again.
    if (newId !== null) {
      console.log(`Created next occurrence of task ${plan.taskId} (${timeZoneOf(plan.userId, timeZones)}): ${newId}`);
      created++;
      const message = quiet.has(plan.taskId) ? null : successorMessage(plan, newId as number, now);
      if (message) messages.push(message);
    }
  }
  return { created, messages };
}

async function claimReminders(now: Date) {
  const { data, error } = await supabase.rpc("claim_due_reminders", { p_now: now.toISOString() });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ReminderRow[];
  return { reminded: rows.length, messages: reminderMessages(rows, now) };
}

interface Subscription {
  id: number;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Encrypts and signs the message with web-push, then sends it with fetch: web-push's own sending
 * uses Node's https module, while fetch is native to the Edge runtime.
 */
function sendPush(subscription: Subscription, message: PushMessage): Promise<Response> {
  const request = webpush.generateRequestDetails(
    { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
    JSON.stringify({ title: message.title, body: message.body, tag: message.tag, url: message.url }),
    { TTL: message.ttlSeconds, urgency: "high", ...(message.topic ? { topic: message.topic } : {}) },
  );
  return fetch(request.endpoint, {
    method: request.method,
    headers: request.headers as Record<string, string>,
    body: new Uint8Array(request.body), // a Node Buffer; copied into a plain array for fetch
  });
}

/** Sends each message to all of its user's devices. Returns counts for the job's response. */
async function sendPushes(messages: PushMessage[]) {
  if (messages.length === 0) return { pushed: 0, pushFailed: 0, subscriptionsRemoved: 0 };

  const userIds = [...new Set(messages.map(m => m.userId))];
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (error) {
    console.error(`Could not load push subscriptions: ${error.message}`);
    return { pushed: 0, pushFailed: messages.length, subscriptionsRemoved: 0 };
  }
  const subscriptions = (data ?? []) as Subscription[];

  let pushed = 0;
  let pushFailed = 0;
  const gone = new Set<number>();
  const delivered = new Set<number>();

  await Promise.all(messages.flatMap(message =>
    subscriptions
      .filter(s => s.user_id === message.userId)
      .map(async subscription => {
        try {
          const response = await sendPush(subscription, message);
          if (response.ok) {
            pushed++;
            delivered.add(subscription.id);
          } else if (response.status === 404 || response.status === 410) {
            // The browser dropped the subscription (app removed, permission revoked).
            gone.add(subscription.id);
          } else {
            pushFailed++;
            console.error(`Push to subscription ${subscription.id} failed: ${response.status} ${await response.text()}`);
          }
        } catch (e) {
          pushFailed++;
          console.error(`Push to subscription ${subscription.id} failed: ${e instanceof Error ? e.message : e}`);
        }
      })
  ));

  if (gone.size > 0) {
    const { error } = await supabase.from("push_subscriptions").delete().in("id", [...gone]);
    if (error) console.error(`Could not remove expired subscriptions: ${error.message}`);
  }
  if (delivered.size > 0) {
    const { error } = await supabase
      .from("push_subscriptions")
      .update({ last_success_at: new Date().toISOString() })
      .in("id", [...delivered]);
    if (error) console.error(`Could not update subscriptions: ${error.message}`);
  }

  return { pushed, pushFailed, subscriptionsRemoved: gone.size };
}
