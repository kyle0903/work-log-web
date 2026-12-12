-- 履歷日誌 schema — SPEC §3
-- Every table carries user_id and is locked to its owner by RLS.

create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null,               -- palette key: sage | apricot | lavender | mist | rose
  sort_order int not null default 0,
  archived boolean not null default false,
  unique (user_id, name)
);

create table topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid not null references projects on delete cascade,
  name text not null,
  unique (project_id, name)
);

create table skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  aliases text[] not null default '{}',
  unique (user_id, name)
);

create table topic_skills (
  topic_id uuid not null references topics on delete cascade,
  skill_id uuid not null references skills on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'suggested' check (status in ('suggested', 'confirmed')),
  primary key (topic_id, skill_id)
);

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  position int not null,
  project_id uuid not null references projects on delete restrict,
  topic_id uuid references topics on delete set null,
  detail text not null,
  is_chore boolean not null default false,
  chore_overridden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entries_user_date on entries (user_id, date);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  project_id uuid not null references projects on delete restrict,
  content text not null,
  done boolean not null default false,
  entry_id uuid references entries on delete set null
);
create index tasks_user_date on tasks (user_id, date);

create table client_aliases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  alias text not null,
  enabled boolean not null default true,
  unique (user_id, name)
);

create table profile (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  basic jsonb not null default '{}',
  current_job jsonb not null default '{}',
  educations jsonb not null default '[]',
  past_jobs jsonb not null default '[]',
  certificates jsonb not null default '[]',
  languages jsonb not null default '[]',
  autobiography_settings jsonb not null default '{"tone":"穩重","length":800,"focus":""}'
);

create table target_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  focus text not null default '',
  tone text not null default '穩重',
  length int not null default 800
);

create table resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  target_role_id uuid references target_roles on delete set null,
  created_at timestamptz not null default now(),
  source_topic_ids uuid[] not null default '{}',
  content jsonb not null,
  note text not null default ''
);

-- Data API access for signed-in users only (anon gets nothing), regardless of
-- the project's "grant API access to new tables" setting.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- RLS: owner only, on every table.
do $$
declare t text;
begin
  foreach t in array array['projects','topics','skills','topic_skills','entries','tasks',
                           'client_aliases','profile','target_roles','resume_versions']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy owner_all on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
