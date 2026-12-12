-- One-off: fold small topics into broader ones (agreed 2026-12-09).
-- Run once in the Supabase SQL Editor. One transaction: any failed lookup
-- (missing or ambiguous) rolls everything back.

begin;

create or replace function pg_temp.tid(p text, t text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select tp.id into strict r from topics tp join projects pj on pj.id = tp.project_id
    where pj.name = p and tp.name = t;
  return r;
exception when others then raise exception 'topic not found or not unique: % / %', p, t;
end $$;

do $$
declare
  merges text[][] := array[
    -- project, from topic, to topic
    ['FC', 'FC停止服務功能', 'FC升級包'],                 -- #1
    ['IT維運', '內部主機Nginx升級', '內部主機維運'],      -- #2
    ['IT維運', '防火牆規則清查', '內部主機維運'],         -- #3
    ['SAFE3', 'Blacklist告警bug', 'SAFE3 bug修正'],       -- #4
    ['SAFE3', '解析匯出bug', 'SAFE3 bug修正'],            -- #5
    ['SAFE3', '關鍵字濾除', 'SAFE3 bug修正'],             -- #6
    ['SAFE3', 'FC設定檔少beats config', 'SAFE3 bug修正']  -- #7
  ];
  m text[];
  src uuid[] := '{}';
  dst uuid[] := '{}';
  party uuid;
begin
  -- Look everything up before changing anything.
  foreach m slice 1 in array merges loop
    src := src || pg_temp.tid(m[1], m[2]);
    dst := dst || pg_temp.tid(m[1], m[3]);
  end loop;
  party := pg_temp.tid('其他', '處級聯誼');

  for i in 1 .. array_length(src, 1) loop
    perform merge_topics(src[i], dst[i]);
  end loop;

  -- #8: a department event, not résumé work. Marked by hand so the rule
  -- (a topic means work) does not turn it back.
  update entries set is_chore = true, chore_overridden = true where topic_id = party;
end $$;

commit;

-- Check: expect one row per remaining topic, none of the merged names.
select t.name, count(e.id) as entries from topics t left join entries e on e.topic_id = t.id
  where t.name in ('FC升級包', '內部主機維運', 'SAFE3 bug修正', 'FC停止服務功能', '內部主機Nginx升級',
                   '防火牆規則清查', 'Blacklist告警bug', '解析匯出bug', '關鍵字濾除', 'FC設定檔少beats config')
  group by t.name order by t.name;
