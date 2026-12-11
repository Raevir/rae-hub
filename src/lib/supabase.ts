// The hub's only connection to its Supabase project, shared by every module through their
// `account` prop (see Account in @reavir/module-contract): one client, so one session and one
// sign-in for the whole hub. Sessions are kept in local storage.
import { createClient } from "@supabase/supabase-js";
import { track } from "@reavir/ui";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (see .env.example).");
}

type RequestListener = (request: Promise<unknown>) => void;
const listeners = new Set<RequestListener>();

/**
 * `fetch`, counted for the hub's activity bar (@reavir/ui), and shown to the modules watching
 * requests (for loading indicators of their own).
 */
const watchedFetch: typeof fetch = (input, init) => {
  const request = track(fetch(input, init));
  for (const listener of listeners) {
    try { listener(request); } catch (error) { console.error(error); }
  }
  return request;
};

export const supabase = createClient(url, key, { global: { fetch: watchedFetch } });

/** Calls `listener` with each request from now on; returns the function that stops it. */
export function watchRequests(listener: RequestListener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
