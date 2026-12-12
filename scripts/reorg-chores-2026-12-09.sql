-- One-off: apply the "no topic = chore" rule to existing data (agreed 2026-12-09).
-- 1. Topic-less entries worth a résumé are put under a topic (new or existing).
-- 2. Every other topic-less entry, and every 週會報告 entry, becomes a chore.
-- Run once in the Supabase SQL Editor. One transaction: any failed lookup
-- (missing or ambiguous) rolls everything back.

begin;

create or replace function pg_temp.eid(d date, pat text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select id into strict r from entries where date = d and detail like pat;
  return r;
exception when others then raise exception 'entry not found or not unique: % %', d, pat;
end $$;

-- The topic (project, name), created when it does not exist yet.
create or replace function pg_temp.topic(p text, t text) returns uuid language plpgsql as $$
declare pid uuid; uid uuid; r uuid;
begin
  select id, user_id into strict pid, uid from projects where name = p;
  select id into r from topics where project_id = pid and name = t;
  if r is null then
    insert into topics (project_id, name, user_id) values (pid, t, uid) returning id into r;
  end if;
  return r;
exception when no_data_found or too_many_rows then raise exception 'project not found or not unique: %', p;
end $$;

do $$
declare
  moves text[][] := array[
    -- project, topic, date, detail (LIKE pattern)
    ['Grok解析', 'AIX syslog解析', '2026-05-27', '和其他RD討論欄位命名邏輯%'],
    ['Grok解析', 'AIX syslog解析', '2026-05-27', '和OP溝通欄位需求%'],
    ['Grok解析', 'AIX syslog解析', '2026-05-28', '問Tina log的時間%'],
    ['Grok解析', 'Azure解析', '2026-06-05', '和owen拿sample log%'],
    ['Grok解析', 'Azure解析', '2026-08-26', '寫信給samson確認欄位命名%'],
    ['Grok解析', 'Windows DNS解析', '2026-06-03', '開發與測試新解析%'],
    ['Grok解析', 'Windows DNS解析', '2026-06-03', '將新解析所有的csv rowlog%'],
    ['Grok解析', 'Windows DNS解析', '2026-06-08', '發信給解析相關的人員%'],
    ['Grok解析', '商研院filebeat解析', '2026-10-21', '詢問tina欄位這樣命名%'],
    ['Grok解析', 'Cisco Switch解析', '2026-07-21', '開發cisco switch的解析%'],
    ['SAFE3', '排程匯出CSV檔名帶時間區間', '2026-05-29', '解決檔名命名的時區問題%'],
    ['SAFE3', '版本打包', '2026-06-02', '測試原本5.3.0修改的內容%'],
    ['SAFE3', '版本打包', '2026-09-10', '打包測試的patch包%'],
    ['SAFE3', '客戶問題處理', '2026-07-02', '去客戶端解決問題%'],
    ['SAFE3', '線上更新', '2026-11-12', 'safe3回應通知業務的訊息%'],
    ['SAFE3', '預設報表', '2026-09-02', '換掉django command%'],
    ['SAFE3', '預設報表', '2026-09-04', '開發safe3前端i18n%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-07-17', '修改黑名單無法新增超過50字元%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-08-07', '開始處理disk error%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-09-15', '修改測試失敗的前端顯示%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-09-22', '解決前端顯示小黑方塊%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-10-14', '解決登入逾時bug%'],
    ['SAFE3', 'SAFE3 bug修正', '2026-11-05', '開發轉發port的bug%'],
    ['SAFE3', 'Log欄位與時間正規化', '2026-06-09', '開發忽略欄位正規化%'],
    ['SAFE3', 'Log欄位與時間正規化', '2026-06-15', '新建一個屬於filebeat的mapping template%'],
    ['SAFE3', 'Log欄位與時間正規化', '2026-08-21', '修正Beats Log時間欄位%'],
    ['SAFE3', 'Log欄位與時間正規化', '2026-08-21', '修正514port和5044port%'],
    ['SAFE3', 'SonarQube程式碼品質', '2026-06-01', '做sonarqube的排查%'],
    ['SAFE3', 'SonarQube程式碼品質', '2026-10-01', '修好 code smell%'],
    ['SAFE3', 'RedHat版安裝', '2026-10-12', '開發redhat版的安裝%'],
    ['FC', 'FC升級包', '2026-12-04', '修正FC更新流程%'],
    ['FC', 'FC bug修正', '2026-07-15', '修改與測試FC BUG%'],
    ['FC', 'FC bug修正', '2026-07-16', '修正sed字串SyntaxWarning%'],
    ['FC', 'FC停止服務功能', '2026-12-04', '開發 FC 停止服務%'],
    ['IT維運', '開發測試環境建置', '2026-05-25', '用Proxmox Virtual開一台新的VM%'],
    ['IT維運', '開發測試環境建置', '2026-05-28', '更新遠端主機的safe3資料夾%'],
    ['IT維運', '開發測試環境建置', '2026-05-28', '重新安裝safe3%'],
    ['IT維運', '開發測試環境建置', '2026-05-29', '在Linux安裝Nodejs和yarn%'],
    ['IT維運', '開發測試環境建置', '2026-07-01', '建立不同架構的safe3機器%'],
    ['IT維運', '開發測試環境建置', '2026-07-27', '新機器安裝filebeat%'],
    ['IT維運', '開發測試環境建置', '2026-07-31', '建立更好的開發pipeline%'],
    ['IT維運', '開發測試環境建置', '2026-08-05', '在VM新增硬碟%'],
    ['IT維運', '開發測試環境建置', '2026-09-03', '升級主機的safe3，並做snapshot%'],
    ['IT維運', '開發測試環境建置', '2026-09-09', '開發測試資料腳本%'],
    ['IT維運', '開發測試環境建置', '2026-09-17', '重新建立新架構container%'],
    ['IT維運', '開發測試環境建置', '2026-10-05', '測試連線azure windows vm%'],
    ['IT維運', '內部主機維運', '2026-06-02', '更新主機的timezone%'],
    ['IT維運', '內部主機維運', '2026-06-08', '建立SMTP伺服器%'],
    ['IT維運', '內部主機維運', '2026-08-05', '開啟safe3備份功能%'],
    ['IT維運', '內部主機維運', '2026-08-13', '建立ntp server%'],
    ['IT維運', '內部主機維運', '2026-09-02', '配合企業內部資安稽核%'],
    ['IT維運', '內部主機維運', '2026-10-29', '重新安裝 Veeam備份套件%'],
    ['IT維運', '內部主機維運', '2026-11-11', '禁用tempusr登入%'],
    ['IT維運', '內部主機維運', '2026-11-11', '更換爬蟲機密碼%'],
    ['IT維運', 'Jenkins CI/CD', '2026-08-12', '重新寫jenkins的CI/CD流程%'],
    ['專案管理', 'Jira Dashboard', '2026-06-09', '開發jira dashboard%'],
    ['其他', '新人教學', '2026-11-02', '準備教新人解析的筆記%']
  ];
  m text[];
  ids uuid[] := '{}';
  t uuid;
begin
  if (select count(distinct user_id) from projects) <> 1 then
    raise exception 'expected exactly one user';
  end if;

  -- Look every entry up before changing anything, so each lookup sees the
  -- data as it was.
  foreach m slice 1 in array moves loop
    ids := ids || pg_temp.eid(m[3]::date, m[4]);
  end loop;

  for i in 1 .. array_length(moves, 1) loop
    t := pg_temp.topic(moves[i][1], moves[i][2]);
    update entries
      set topic_id = t, project_id = (select project_id from topics where id = t)
      where id = ids[i];
  end loop;

  -- Everything still without a topic is a chore (manual choices are kept).
  update entries set is_chore = true where topic_id is null and not chore_overridden;

  -- The weekly meeting is a chore too (matches the new /週會/ rule).
  update entries set is_chore = true
    where topic_id in (select id from topics where name like '%週會%') and not chore_overridden;

  -- Tasks linked to a moved entry follow it to its new project.
  update tasks tk set project_id = e.project_id
    from entries e where tk.entry_id = e.id and tk.project_id <> e.project_id;
end $$;

commit;

-- Check: expect 0 — no topic-less entry is still counted as résumé work.
select count(*) as topicless_not_chore from entries where topic_id is null and not is_chore;
