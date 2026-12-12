-- Records are now one line of text under a project; a line starting with
-- 「結論：」 is a conclusion (agreed 2026-12-11). Topic names were already folded
-- into the text (「主題：細節」), so the topic tables and the chore flag go.
-- Run once the app has been checked without them.

-- merge_projects without topics.
drop function if exists merge_projects(uuid, uuid);
drop function if exists move_topic(uuid, uuid);
drop function if exists merge_topics(uuid, uuid);

create function merge_projects(src uuid, dst uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if src = dst then return; end if;
  if not exists (select 1 from projects where id = src) or not exists (select 1 from projects where id = dst) then
    raise exception 'project not found';
  end if;
  update entries set project_id = dst where project_id = src;
  update tasks set project_id = dst where project_id = src;
  delete from projects where id = src;
end $$;

revoke execute on function merge_projects(uuid, uuid) from public, anon;
grant execute on function merge_projects(uuid, uuid) to authenticated;

alter table entries drop column topic_id, drop column is_chore, drop column chore_overridden;
drop table topic_skills;
drop table topics;
