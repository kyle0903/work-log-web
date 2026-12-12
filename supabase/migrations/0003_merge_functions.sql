-- Merging and moving, each in one transaction (SPEC §5.5). SECURITY INVOKER,
-- so RLS still limits every statement to the caller's own rows.
-- Invariant kept: an entry's project_id is its topic's project_id.

create function merge_topics(src uuid, dst uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare dst_project uuid;
begin
  if src = dst then return; end if;
  select project_id into dst_project from topics where id = dst;
  if dst_project is null or not exists (select 1 from topics where id = src) then
    raise exception 'topic not found';
  end if;
  update entries set topic_id = dst, project_id = dst_project where topic_id = src;
  insert into topic_skills (topic_id, skill_id, user_id, status)
    select dst, skill_id, user_id, status from topic_skills where topic_id = src
    on conflict (topic_id, skill_id) do nothing;
  delete from topics where id = src;
end $$;

-- Move a topic to another project; if that project already has a topic with
-- the same name, the two are merged.
create function move_topic(topic uuid, dst_project uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare same uuid;
begin
  if not exists (select 1 from projects where id = dst_project) then
    raise exception 'project not found';
  end if;
  select t2.id into same from topics t1 join topics t2
    on t2.project_id = dst_project and t2.name = t1.name and t2.id <> t1.id
    where t1.id = topic;
  if same is not null then
    perform merge_topics(topic, same);
  else
    update topics set project_id = dst_project where id = topic;
    update entries set project_id = dst_project where topic_id = topic;
  end if;
end $$;

-- Fold project src into dst: its topics, entries and tasks move over, then
-- src is deleted.
create function merge_projects(src uuid, dst uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare t uuid;
begin
  if src = dst then return; end if;
  if not exists (select 1 from projects where id = src) or not exists (select 1 from projects where id = dst) then
    raise exception 'project not found';
  end if;
  for t in select id from topics where project_id = src loop
    perform move_topic(t, dst);
  end loop;
  update entries set project_id = dst where project_id = src;
  update tasks set project_id = dst where project_id = src;
  delete from projects where id = src;
end $$;

revoke execute on function merge_topics(uuid, uuid), move_topic(uuid, uuid), merge_projects(uuid, uuid) from public, anon;
grant execute on function merge_topics(uuid, uuid), move_topic(uuid, uuid), merge_projects(uuid, uuid) to authenticated;
