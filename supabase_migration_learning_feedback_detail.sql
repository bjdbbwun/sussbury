-- ---------------------------------------------------------------------------
-- learning_feedback: what the card looked like when the person answered
--
-- A correction on its own says "this was wrong". It does not say what the
-- product was looking at: a score of 100 and a score of 25 are two different
-- mistakes, and the signals are the rules that fired. Keeping them with the row
-- is what lets a disagreement be read later without guessing.
--
-- Nothing personal is added here: no account id, no address, no device. The
-- only link to a person stays subject_key, the salted hash that exists for
-- deletion.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

alter table public.learning_feedback
    add column if not exists risk_score integer,
    add column if not exists signals jsonb,
    add column if not exists reason text;

comment on column public.learning_feedback.risk_score is
    'The 0-100 score the engine gave this check, null when it gave none.';
comment on column public.learning_feedback.signals is
    'The rule codes the engine fired, as a JSON array of strings. No page text.';
comment on column public.learning_feedback.reason is
    'Which mistake it was: a scam that was not caught, or a normal thing that was flagged.';

do $$
begin
    if not exists (
        select 1 from pg_constraint where conname = 'learning_feedback_reason_check'
    ) then
        alter table public.learning_feedback
            add constraint learning_feedback_reason_check
            check (reason is null or reason in ('scam_missed', 'normal_flagged'));
    end if;
end $$;

-- The report the owner reads: the rows people said were wrong, newest first.
create index if not exists learning_feedback_disagreed_idx
    on public.learning_feedback (created_at desc)
    where agreed = false;
