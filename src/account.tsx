// One sign-in for the whole hub: the sign-in screen until there is a session, then the hub, with
// the signed-in Account handed to every module (`account` in ModuleProps).
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Account } from "@reavir/module-contract";
import { supabase, watchRequests } from "./lib/supabase";
import { SignInScreen } from "./components/SignInScreen";

const AccountContext = createContext<Account | null>(null);

/** Caches holding one account's files (src/sw.ts), emptied when signing out. */
const ACCOUNT_CACHES = ["images-v1"];

async function signOut() {
  await supabase.auth.signOut();
  await Promise.all(ACCOUNT_CACHES.map(name => globalThis.caches?.delete(name).catch(() => false)));
  // A fresh start: nothing a module kept in memory for this account outlives the session.
  window.location.assign("/");
}

export function AccountGate({ children }: { children: ReactNode }) {
  // undefined while the stored session is read, so the sign-in screen doesn't flash.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const email = session?.user.email;
  // Kept while the user stays the same: a refreshed token doesn't re-render every module.
  const account = useMemo<Account | null>(
    () => (userId ? { user: { id: userId, email }, supabase, signOut, watchRequests } : null),
    [userId, email],
  );

  if (session === undefined) return null;
  if (!account) return <SignInScreen />;

  return (
    <AccountContext.Provider value={account}>
      {/* Keyed by user, so nothing from one account's session carries over to another's. */}
      <div key={account.user.id} className="contents">{children}</div>
    </AccountContext.Provider>
  );
}

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error("useAccount must be used within AccountGate");
  return account;
}
