-- Activate only after the scheduler function is deployed and tested. This is a
-- personal deployment: enroll the one existing configured correspondence owner,
-- not arbitrary current/future auth accounts. Reapplying cannot undo an opt-out.
insert into public.jane_companion_background_accounts(user_id)
select c.user_id from public.claude_routine_connections c
where (select count(*) from public.claude_routine_connections) = 1
  and exists (select 1 from public.jane_companion_messages m where m.user_id = c.user_id)
on conflict (user_id) do nothing;

select cron.schedule(
  'jane-companion-mailbox-background',
  '*/2 * * * *',
  'select jane_companion_private.enqueue_background_ticks();'
);
