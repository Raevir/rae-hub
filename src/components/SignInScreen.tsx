// The hub's sign-in: email and password. Accounts are made in the Supabase dashboard (sign-ups are
// off; README.md, "Backend (Supabase)").
import { FormEvent, useState } from "react";
import { supabase } from "../lib/supabase";

const inputClass =
  "h-11 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[15px] text-white " +
  "placeholder:text-gray-500 transition-colors focus:border-sky-400/70 focus:outline-none focus:ring-1 focus:ring-sky-400/70";

export function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success the session listener (account.tsx) swaps this screen for the hub.
    if (error) setError(error.message);
    setBusy(false);
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 pt-(--safe-top) pb-(--safe-bottom)">
      <form onSubmit={signIn} className="flex w-full max-w-sm flex-col gap-4">
        <div className="mb-3 flex flex-col items-center gap-3 text-center">
          <img src="/pwa-512.png" alt="" draggable={false} className="h-16 w-16 rounded-[22.5%] shadow-lg shadow-black/40 select-none" />
          <h1 className="text-2xl font-semibold tracking-tight text-white">Rae Hub</h1>
          <p className="text-sm text-gray-400">Sign in once for all your modules.</p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-gray-400">Email</span>
          <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-gray-400">Password</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className={inputClass} />
        </label>

        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 h-11 rounded-xl bg-white text-[15px] font-semibold text-gray-950 transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
