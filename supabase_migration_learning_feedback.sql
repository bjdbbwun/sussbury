-- ---------------------------------------------------------------------------
-- learning_feedback: the rows a person agreed to give us
--
-- No name, no account id, no email. The only link back to a person is
-- subject_key, a salted hash that exists so a deletion request can find the
-- rows again. Without that column the table could not honour a deletion; with
-- the account id in it, the table would be a record of who said what.
--
-- A row here means the person read what would be kept and said yes. Nothing
-- writes to this table otherwise, and the server checks that before it looks at
-- the rest of the request.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

create table if not exists public.learning_feedback (
    id                uuid primary key default gen_random_uuid(),
    subject_key       text not null,
    message_text      text not null,
    product_verdict   text not null,
    agreed            boolean not null,
    corrected_verdict text,
    note              text,
    language          text not null default 'unknown',
    model             text not null default 'rules-only',
    content_kind      text not null default 'message',
    created_at        timestamptz not null default now(),
    constraint learning_feedback_product_verdict_check
        check (product_verdict in ('safe', 'suspicious', 'dangerous', 'unknown')),
    constraint learning_feedback_corrected_verdict_check
        check (corrected_verdict is null or corrected_verdict in ('safe', 'suspicious', 'dangerous', 'unknown')),
    -- A correction exists only when the person disagreed, and it says something
    -- different from what the product said.
    constraint learning_feedback_correction_shape_check
        check (
            (agreed = true and corrected_verdict is null)
            or (agreed = false and corrected_verdict is not null and corrected_verdict <> product_verdict)
        ),
    constraint learning_feedback_content_kind_check
        check (content_kind in ('message', 'url', 'wallet', 'file')),
    constraint learning_feedback_message_length_check
        check (char_length(message_text) between 1 and 5000)
);

comment on table public.learning_feedback is
    'Messages a person chose to contribute, with the verdict the product gave and the correction they gave. No account id; subject_key is a salted hash used only for deletion.';

create index if not exists learning_feedback_created_at_idx
    on public.learning_feedback (created_at desc);

create index if not exists learning_feedback_subject_key_idx
    on public.learning_feedback (subject_key);

-- Service role only. The client never reads this table, not even its own rows.
alter table public.learning_feedback enable row level security;
revoke all on public.learning_feedback from public, anon, authenticated;

-- Deletion by the same hash the server computes, so a deletion request does not
-- need the account id to be stored anywhere in the table.
create or replace function public.learning_feedback_delete(p_subject_key text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
    removed integer;
begin
    delete from public.learning_feedback where subject_key = p_subject_key;
    get diagnostics removed = row_count;
    return removed;
end;
$$;

revoke all on function public.learning_feedback_delete(text) from public, anon, authenticated;
grant execute on function public.learning_feedback_delete(text) to service_role;
