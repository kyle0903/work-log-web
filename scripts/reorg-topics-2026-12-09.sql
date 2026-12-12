-- One-off cleanup of projects and topics (agreed 2026-12-09).
-- Run once in the Supabase SQL Editor. Everything is one transaction: if any
-- lookup fails (missing or ambiguous), nothing changes.
-- Numbers (#) refer to the proposal in the chat.

begin;

-- Lookups that fail loudly when a name or entry is missing or not unique.
create or replace function pg_temp.pid(p text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select id into strict r from projects where name = p;
  return r;
exception when others then raise exception 'project not found or not unique: %', p;
end $$;

create or replace function pg_temp.tid(p text, t text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select tp.id into strict r from topics tp join projects pj on pj.id = tp.project_id
    where pj.name = p and tp.name = t;
  return r;
exception when others then raise exception 'topic not found or not unique: % / %', p, t;
end $$;

create or replace function pg_temp.eid(d date, pat text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select id into strict r from entries where date = d and detail like pat;
  return r;
exception when others then raise exception 'entry not found or not unique: % %', d, pat;
end $$;

-- Put one entry under a topic (its project follows the topic).
create or replace function pg_temp.attach(d date, pat text, topic uuid) returns void language plpgsql as $$
declare e uuid := pg_temp.eid(d, pat);
begin
  update entries set topic_id = topic, project_id = (select project_id from topics where id = topic)
    where id = e;
end $$;

create or replace function pg_temp.new_topic(p text, t text) returns uuid language sql as $$
  insert into topics (project_id, name, user_id)
    select id, t, user_id from projects where id = pg_temp.pid(p)
    returning id;
$$;

do $$
declare
  t uuid;
  merges text[][] := array[
    -- topic, from project, to project
    ['5.3.0包版', '專案管理', 'SAFE3'],                       -- #1
    ['Azure解析', '專案管理', 'Grok解析'],                    -- #2
    ['Azure解析', '雲端', 'Grok解析'],
    ['Azure解析', 'SAFE3', 'Grok解析'],
    ['Azure解析', '其他', 'Grok解析'],
    ['Cluster架構學習', '其他', 'SAFE3'],                     -- #3
    ['FC打包', '專案管理', 'FC'],                             -- #4
    ['FC設定檔少beats config', '專案管理', 'SAFE3'],          -- #5
    ['KPMG告警', '專案管理', 'SAFE3'],                        -- #6
    ['KPMG告警', '其他', 'SAFE3'],
    ['M365寄信', '專案管理', 'SAFE3'],                        -- #7
    ['Nginx升級', 'IT維運', 'SAFE3'],                         -- #8 (after the split below)
    ['Nginx升級', '專案管理', 'SAFE3'],
    ['SLB新機器部署', '專案管理', 'SLB'],                     -- #9
    ['SLB新機器部署', 'SAFE3', 'SLB'],
    ['Windows DNS解析', '專案管理', 'Grok解析'],              -- #10
    ['Winlogbeat雙拋', 'Grok解析', 'SAFE3'],                  -- #11
    ['商研院filebeat解析', '專案管理', 'Grok解析'],           -- #12
    ['客製化解析', '專案管理', 'Grok解析'],                   -- #13
    ['第一金vCenter解析', 'IT維運', 'Grok解析'],              -- #14
    ['第一金vCenter解析', '專案管理', 'Grok解析'],
    ['證交所filebeat解析', 'SAFE3', 'Grok解析'],              -- #15
    ['線上更新', '其他', 'SAFE3'],                            -- #16
    ['自動化測試機', '專案管理', 'SAFE3'],                    -- #17
    ['週會報告', '其他', '專案管理']                          -- #18
  ];
  m text[];
  chores uuid[];
begin
  if (select count(distinct user_id) from projects) <> 1 then
    raise exception 'expected exactly one user';
  end if;

  -- #8: internal machines' Nginx upgrades stay in IT維運 as their own topic.
  t := pg_temp.new_topic('IT維運', '內部主機Nginx升級');
  perform pg_temp.attach('2026-07-16', '升級linux其他機台%', t);
  perform pg_temp.attach('2026-11-20', '幫爬蟲機與線上更新主機升級%', t);

  -- A. Same-name topics (#1–#18)
  foreach m slice 1 in array merges loop
    perform merge_topics(pg_temp.tid(m[2], m[1]), pg_temp.tid(m[3], m[1]));
  end loop;

  -- #19
  perform merge_topics(pg_temp.tid('SAFE3', '報表視覺元件與腳本'), pg_temp.tid('SAFE3', '預設報表'));

  -- #21 (runs after #11 put Winlogbeat雙拋 under SAFE3)
  perform merge_topics(pg_temp.tid('SAFE3', 'Logstash雙拋'), pg_temp.tid('SAFE3', 'Winlogbeat雙拋'));

  -- #20
  -- Look the id up first: a function in WHERE runs once per row and would
  -- no longer find the old name after the rename.
  t := pg_temp.tid('SAFE3', '5.3.0包版');
  update topics set name = '版本打包' where id = t;
  perform pg_temp.attach('2026-06-24', '用Jenkins打包patch%', t);
  perform pg_temp.attach('2026-06-24', '測試patch包是否正常%', t);
  perform pg_temp.attach('2026-09-03', '測試新機器的5.2.0打包%', t);
  perform pg_temp.attach('2026-10-07', '打包5.1.0_hotfix%', t);

  -- #22
  t := pg_temp.new_topic('SAFE3', 'SAFE MENU');
  perform pg_temp.attach('2026-09-21', '開發 Support 檔放在SAFE MENU%', t);
  perform pg_temp.attach('2026-12-02', '開發SAFE MENU%', t);

  -- #23
  t := pg_temp.new_topic('SAFE3', '客戶問題處理');
  perform pg_temp.attach('2026-10-05', '解決客戶問題 - 編輯頁面無法載入%', t);
  perform pg_temp.attach('2026-10-07', '解決客戶問題 - 確認是否因版本不同%', t);
  perform pg_temp.attach('2026-10-08', '解決客戶問題 - 確認 CVE%', t);

  -- #24
  t := pg_temp.new_topic('Grok解析', 'Linux DNS解析');
  perform pg_temp.attach('2026-09-15', '開發Linux DNS解析%', t);
  perform pg_temp.attach('2026-09-22', '檢查Linux解析登入和登出%', t);

  -- #25
  t := pg_temp.tid('SAFE3', '主機檢查與NTP校時排程');
  perform pg_temp.attach('2026-08-21', '出這個排程檢查腳本的story%', t);
  perform pg_temp.attach('2026-09-03', '寫前一日系統檢查的內建排程%', t);

  -- #26
  t := pg_temp.tid('SAFE3', '預設報表');
  perform pg_temp.attach('2026-09-01', '完成報表主單的comment%', t);
  perform pg_temp.attach('2026-09-24', 'Link 所有修改預設報表的單%', t);

  -- D. Process work the chore rules missed
  chores := array[
    pg_temp.eid('2026-06-01', 'push上去gitlab%'),
    pg_temp.eid('2026-07-24', '把新解析程式碼push到gitlab%'),
    pg_temp.eid('2026-08-26', '合併wenyu的分支%'),
    pg_temp.eid('2026-09-02', '解所有的衝突%'),
    pg_temp.eid('2026-09-30', '解gitlab衝突%'),
    pg_temp.eid('2026-10-07', 'cherrypick wenyu的branch%'),
    pg_temp.eid('2026-09-01', '完成報表主單的comment%'),
    pg_temp.eid('2026-09-24', 'Link 所有修改預設報表的單%')
  ];
  update entries set is_chore = true, chore_overridden = true where id = any (chores);

  -- #27
  perform merge_projects(pg_temp.pid('雲端'), pg_temp.pid('IT維運'));

  -- Tasks linked to a moved entry follow it to its new project.
  update tasks tk set project_id = e.project_id
    from entries e where tk.entry_id = e.id and tk.project_id <> e.project_id;
end $$;

commit;

-- Check: no topic name in two projects any more (expect no rows).
select name, count(*) from topics group by name having count(*) > 1;
