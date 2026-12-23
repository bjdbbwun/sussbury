-- ---------------------------------------------------------------------------
-- brand_templates: the pages a copy is built from, in the database
--
-- The seven pages the engine knows were a constant in the code. A constant is
-- a page nobody can add without a deploy, and a brand list is exactly the kind
-- of thing that changes between releases: a new bank's sign-in page is captured,
-- an old one moves, a vendor swaps its form.
--
-- So the rows live here, and the code reads them. The constant stays as the
-- fallback for the one case that must never cost a caller a verdict: the table
-- missing, empty, or the query failing. That fallback is the seven pages below,
-- and a test holds the two together.
--
-- A fingerprint is the page's structure, never its words, colours or images:
-- forms, where each posts, the fields in order, the controls, and how many words
-- the title has. Nothing here is personal and nothing here came from a visitor.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

create table if not exists public.brand_templates (
    id               text primary key,
    brand            text not null,
    kind             text not null default 'home',
    official_domains text[] not null,
    source           text not null,
    captured_at      date not null,
    fingerprint      jsonb not null,
    active           boolean not null default true,
    updated_at       timestamptz not null default now(),
    constraint brand_templates_kind_check check (kind in ('home', 'login')),
    constraint brand_templates_domains_check check (array_length(official_domains, 1) >= 1),
    -- The shape the matcher needs. A row that does not carry it is a row the
    -- engine cannot use, and it is refused here rather than at scan time.
    constraint brand_templates_fingerprint_check check (
        fingerprint ? 'forms'
        and fingerprint ? 'actions'
        and fingerprint ? 'types'
        and fingerprint ? 'names'
        and fingerprint ? 'buttons'
        and fingerprint ? 'titleWords'
        and jsonb_typeof(fingerprint -> 'actions') = 'array'
        and jsonb_typeof(fingerprint -> 'types') = 'array'
        and jsonb_typeof(fingerprint -> 'names') = 'array'
        and jsonb_typeof(fingerprint -> 'buttons') = 'array'
    )
);

comment on table public.brand_templates is
    'The structure of a brand''s own page, one row per page. Read by the scan through the service key; no client reads it.';

create index if not exists brand_templates_active_idx on public.brand_templates (active) where active;

-- Nobody but the server: the engine reads this with the service key, and the
-- client has no use for a table of fingerprints.
alter table public.brand_templates enable row level security;
revoke all on public.brand_templates from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seed: the seven pages the engine knows today
--
-- Re-running updates the structure and leaves `active` alone: a page someone
-- switched off stays off until someone switches it back on.
-- ---------------------------------------------------------------------------

insert into public.brand_templates (id, brand, kind, official_domains, source, captured_at, fingerprint) values
('bmci-home', 'BMCI', 'home', ARRAY['bmci.ma']::text[], 'https://www.bmci.ma/', '2026-12-22', '{"forms":8,"actions":["self","self","self","/trouver-une-agence","self","self","self","self"],"types":["text","number","number","number","text","text","text","tel","email","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","text","number","number","number","text","text","text","tel","email","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","text","radio","radio","text","text","text","number","number","number","tel","tel","email","text","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","radio","radio","text","number","number","number","text","text","text","text","email","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","radio","radio","text","number","number","number","text","text","number","number","number","text","text","radio","radio","email","email","text","text","text","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","hidden","text","submit"],"names":["input4","input8","input8","input8","input5","input7","input46","input44","input41","input481","input301","gformajax","gformsubmissionmethod","gformtheme","gformstylesettings","issubmit197","gformsubmit","gformcurrency","gformuniqueid","state197","gformtargetpagenumber197","gformsourcepagenumber197","gformfieldvalues","input4","input8","input8","input8","input5","input7","input46","input44","input41","input481","input301","gformajax","gformsubmissionmethod","gformtheme","gformstylesettings","issubmit197","gformsubmit","gformcurrency","gformuniqueid","state197","gformtargetpagenumber197","gformsourcepagenumber197","gformfieldvalues","bnpcarte","wphttpreferer","rech","input1","input1","input4","input5","input7","input8","input8","input8","input18","input19","input45","input39","input431","input301","gformajax","gformsubmissionmethod","gformtheme","gformstylesettings","issubmit5","gformsubmit","gformcurrency","gformuniqueid","state5","gformtargetpagenumber5","gformsourcepagenumber5","gformfieldvalues","input1","input1","input4","input8","input8","input8","input5","input7","input35","input36","input31","input391","input301","gformajax","gformsubmissionmethod","gformtheme","gformstylesettings","issubmit27","gformsubmit","gformcurrency","gformuniqueid","state27","gformtargetpagenumber27","gformsourcepagenumber27","gformfieldvalues","input1","input1","input4","input8","input8","input8","input5","input7","input13","input13","input13","input11","input12","input16","input16","input17","input31","input35","input38","input36","input401","input301","gformajax","gformsubmissionmethod","gformtheme","gformstylesettings","issubmit32","gformsubmit","gformcurrency","gformuniqueid","state32","gformtargetpagenumber32","gformsourcepagenumber32","gformfieldvalues","s"],"buttons":["submit","button","button","submit","submit","button","button","submit","submit","submit","submit","submit","submit","submit","button","submit","submit","button","button","button","submit","submit","button","button","button","submit","submit","submit","submit","submit"],"titleWords":3}'::jsonb),
  ('bankofafrica-login', 'Bank of Africa', 'login', ARRAY['bankofafrica.ma', 'bmcebank.ma', 'bmcedirect.ma']::text[], 'https://www.bmcedirect.ma/fr/identification/authentification.html', '2026-12-22', '{"forms":1,"actions":["self"],"types":["text","password"],"names":["cmuser","cmpwd"],"buttons":[],"titleWords":6}'::jsonb),
  ('creditdumaroc-home', 'Crédit du Maroc', 'home', ARRAY['creditdumaroc.ma']::text[], 'https://www.creditdumaroc.ma/', '2026-12-22', '{"forms":2,"actions":["self","self"],"types":["text","submit","hidden","hidden","text","text","submit","hidden","hidden"],"names":["searchblockform","op","formbuildid","formid","recherche","searchblockform","op","formbuildid","formid"],"buttons":["button","submit","button","submit","submit","submit","submit","submit","button","submit","button","button","button","button","button","button","button","button","button","button","submit","submit"],"titleWords":5}'::jsonb),
  ('cashplus-home', 'Cash Plus', 'home', ARRAY['cashplus.ma']::text[], 'https://www.cashplus.ma/', '2026-12-22', '{"forms":1,"actions":["self"],"types":["checkbox","checkbox","checkbox","submit"],"names":["marketing2","personalization2","analytics2"],"buttons":["submit"],"titleWords":8}'::jsonb),
  ('bankofafrica-home', 'Bank of Africa', 'home', ARRAY['bankofafrica.ma', 'bmcebank.ma']::text[], 'https://www.bankofafrica.ma/', '2026-12-22', '{"forms":6,"actions":["/fr/search/node","/fr/search/node","self","self","self","self"],"types":["hidden","search","submit","search","submit","hidden","text","text","email","text","checkbox","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","text","text","email","text","checkbox","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","text","text","email","text","checkbox","checkbox","checkbox","hidden","hidden","hidden","hidden","hidden","text","text","email","tel","hidden","checkbox","submit"],"names":["keys","keys","currentmarcher","nom","prenom","email","client","mentions","offres","producttitle","currentmarcher","indicatif","country","mobilecountrycode","nom","prenom","email","client","mentions","offres","producttitle","currentmarcher","indicatif","country","mobilecountrycode","nom","prenom","email","client","mentions","offres","producttitle","currentmarcher","indicatif","country","mobilecountrycode","nom","prenom","email","phonenumber","indicatif","conditiongenerale"],"buttons":["button","submit","button","button","button","button","button","submit","button","submit","button","submit","button","button","button","button","button","button","button","button","button","submit","submit","submit"],"titleWords":12}'::jsonb),
  ('creditdumaroc-login', 'Crédit du Maroc', 'login', ARRAY['creditdumaroc.ma', 'mycdm.ma']::text[], 'https://www.mycdm.ma/', '2026-12-22', '{"forms":1,"actions":["self"],"types":["text","password"],"names":["usename","password"],"buttons":["button","button","button","button","button","button","button","button","submit"],"titleWords":4}'::jsonb),
  ('creditagricole-login', 'Crédit Agricole du Maroc', 'login', ARRAY['creditagricole.ma']::text[], 'https://www.creditagricole.ma/fr/user/login', '2026-12-22', '{"forms":1,"actions":["/fr/user/login"],"types":["text","password"],"names":["name","pass"],"buttons":["submit"],"titleWords":11}'::jsonb)
on conflict (id) do update set
    brand = excluded.brand,
    kind = excluded.kind,
    official_domains = excluded.official_domains,
    source = excluded.source,
    captured_at = excluded.captured_at,
    fingerprint = excluded.fingerprint,
    updated_at = now();
