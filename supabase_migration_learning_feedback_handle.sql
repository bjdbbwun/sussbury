-- ---------------------------------------------------------------------------
-- learning_feedback: a second way back to the row, without the salt
--
-- The account id is not in this table; a row is found for deletion by
-- recomputing a salted hash from FEEDBACK_PEPPER. That works exactly as long as
-- the pepper never changes. Rotate it, or lose it, and every row written before
-- the change becomes unreachable by the account that contributed it, while the
-- settings screen still promises that deleting the account removes them.
--
-- So every row also carries deletion_handle: a plain random uuid that says
-- nothing about the person and is not derived from anything about them. The
-- screen keeps the handle it was handed when it contributed a message, and
-- sends those handles back with a deletion request. The salted hash stays, and
-- still covers the rows written from another device or before handles were
-- kept. Two independent paths, and neither one is a secret.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

alter table public.learning_feedback
    add column if not exists deletion_handle uuid not null default gen_random_uuid();

comment on column public.learning_feedback.deletion_handle is
    'A plain random uuid naming this row and nothing else. The device that contributed the message keeps it, so a deletion does not depend on the pepper alone.';

create unique index if not exists learning_feedback_deletion_handle_idx
    on public.learning_feedback (deletion_handle);
