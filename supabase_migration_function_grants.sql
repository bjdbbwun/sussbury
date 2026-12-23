-- Function grants: close the door that `revoke ... from anon, authenticated` leaves open.
--
-- Postgres grants EXECUTE on a new function to PUBLIC, and PUBLIC means every
-- role that exists now or later. `revoke ... from anon, authenticated` takes the
-- grant away from those two roles and leaves PUBLIC's grant untouched, so the
-- function stays callable by anyone the project ever adds a role for — including
-- an unauthenticated request that arrives through a new API path.
--
-- The revoke has to name public, and the grant that follows it has to name the
-- one role that needs the function. Everything here is idempotent: running it
-- again changes nothing.

-- The judge's queue and its pruning job are server-side work. No client calls them.
revoke all on function public.ai_judge_take(text, integer) from public, anon, authenticated;
revoke all on function public.ai_judge_prune(integer) from public, anon, authenticated;
grant execute on function public.ai_judge_take(text, integer) to service_role;
grant execute on function public.ai_judge_prune(integer) to service_role;

-- Deleting a feedback subject is server-side too.
revoke all on function public.learning_feedback_delete(text) from public, anon, authenticated;
grant execute on function public.learning_feedback_delete(text) to service_role;

-- The tables behind them are read and written only by the server.
revoke all on public.ai_judge_cache from public, anon, authenticated;
revoke all on public.ai_judge_usage from public, anon, authenticated;
revoke all on public.learning_feedback from public, anon, authenticated;
grant all on public.ai_judge_cache to service_role;
grant all on public.ai_judge_usage to service_role;
grant all on public.learning_feedback to service_role;
