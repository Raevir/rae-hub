-- Notifications for the desktop app, which can't receive Web Push. The server job (tick) also
-- broadcasts every notification on a private Realtime channel per user, `notifications:<user id>`,
-- and the desktop app listens while it runs. Private channels are checked against policies on
-- realtime.messages: a signed-in user may only listen on their own channel. Only the service role
-- (the job) sends, so there is no insert policy.

create policy "Users receive their own notifications"
on realtime.messages
for select
to authenticated
using (
  (select realtime.topic()) = 'notifications:' || (select auth.uid())::text
  and realtime.messages.extension = 'broadcast'
);
