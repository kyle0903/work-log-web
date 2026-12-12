-- Profile fields that the 104 résumé has (2026-12-10): job preferences
-- (求職條件) and side projects (專案成就).
alter table profile add column if not exists job_preferences jsonb not null default '{}';
alter table profile add column if not exists side_projects jsonb not null default '[]';
