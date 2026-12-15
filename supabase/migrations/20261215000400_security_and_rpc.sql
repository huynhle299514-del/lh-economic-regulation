-- =====================================================================
-- Migration 4: row-level security, storage, and transactional RPCs
-- ARCHITECTURE §5, DATABASE_DESIGN §4.3
-- =====================================================================

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;

-- ---------------------------------------------------------------------
-- RLS: tenancy tables
-- ---------------------------------------------------------------------
alter table public.organizations enable row level security;
create policy organizations_select on public.organizations for select to authenticated
  using (app.is_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (app.has_role(id, array['owner','admin'])) with check (app.has_role(id, array['owner','admin']));
create policy organizations_delete_demo on public.organizations for delete to authenticated
  using (is_demo and app.has_role(id, array['owner']));
-- insert only through create_organization()

alter table public.profiles enable row level security;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on a.organization_id = b.organization_id
     where a.user_id = auth.uid() and b.user_id = profiles.id and a.revoked_at is null));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

alter table public.memberships enable row level security;
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or app.is_member(organization_id));
create policy memberships_update on public.memberships for update to authenticated
  using (app.has_role(organization_id, array['owner','admin']))
  with check (app.has_role(organization_id, array['owner','admin']));
create policy memberships_delete on public.memberships for delete to authenticated
  using (app.has_role(organization_id, array['owner','admin']) or user_id = auth.uid());

-- keep at least one owner; only owners grant/remove ownership
create or replace function app.trg_membership_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := coalesce(new.organization_id, old.organization_id);
begin
  if auth.uid() is not null then
    if (tg_op = 'UPDATE' and (new.role = 'owner' or old.role = 'owner') and new.role is distinct from old.role)
       or (tg_op = 'DELETE' and old.role = 'owner') then
      if not app.has_role(v_org, array['owner']) then
        raise exception 'Chỉ Chủ sở hữu mới được thay đổi quyền Chủ sở hữu.' using errcode = '42501';
      end if;
    end if;
  end if;
  if (tg_op = 'DELETE' and old.role = 'owner')
     or (tg_op = 'UPDATE' and old.role = 'owner' and (new.role <> 'owner' or new.revoked_at is not null)) then
    if exists (select 1 from public.organizations where id = v_org)
       and not exists (select 1 from public.memberships
                        where organization_id = v_org and role = 'owner' and revoked_at is null
                          and id <> old.id) then
      raise exception 'Tổ chức phải có ít nhất một Chủ sở hữu.' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger memberships_guard before update or delete on public.memberships
  for each row execute function app.trg_membership_guard();

alter table public.organization_invitations enable row level security;
create policy invitations_select on public.organization_invitations for select to authenticated
  using (app.has_role(organization_id, array['owner','admin'])
         or lower(email) = lower(coalesce(auth.jwt()->>'email', '')));
create policy invitations_insert on public.organization_invitations for insert to authenticated
  with check (app.has_role(organization_id, array['owner','admin']));
create policy invitations_update on public.organization_invitations for update to authenticated
  using (app.has_role(organization_id, array['owner','admin']))
  with check (app.has_role(organization_id, array['owner','admin']));

alter table public.org_counters enable row level security;   -- no policies: functions only

alter table public.audit_logs enable row level security;
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (app.can_govern(organization_id));

alter table public.resource_categories enable row level security;
create policy resource_categories_select on public.resource_categories for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- RLS: tenant data tables (uniform)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  -- entities: members read, writers create/update, governors delete
  foreach t in array array['departments','employees','resources','resource_dependencies','documents','evidence',
                           'findings','recommendations','decisions','outcomes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.is_member(organization_id))', t||'_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (app.can_write(organization_id))', t||'_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (app.can_write(organization_id)) with check (app.can_write(organization_id))', t||'_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (app.can_govern(organization_id))', t||'_delete', t);
  end loop;
  -- link tables: writers link and unlink
  foreach t in array array['evidence_resources','finding_evidence','finding_resources','recommendation_findings',
                           'decision_evidence','decision_recommendations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.is_member(organization_id))', t||'_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (app.can_write(organization_id))', t||'_insert', t);
    execute format('create policy %I on public.%I for delete to authenticated using (app.can_write(organization_id))', t||'_delete', t);
  end loop;
end $$;

-- resource_dependencies are edges, not chain records: writers may delete them
create policy resource_dependencies_delete_writer on public.resource_dependencies for delete to authenticated
  using (app.can_write(organization_id));

-- ---------------------------------------------------------------------
-- Storage: private bucket, objects under "<organization_id>/..."
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('evidence', 'evidence', false, 10485760)
on conflict (id) do nothing;

create or replace function app.storage_org(object_name text) returns uuid
language sql immutable as $$
  select case when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(object_name, '/', 1)::uuid end;
$$;

create policy evidence_files_select on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and app.is_member(app.storage_org(name)));
create policy evidence_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and app.can_write(app.storage_org(name)));
create policy evidence_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and app.can_write(app.storage_org(name)));

-- ---------------------------------------------------------------------
-- RPC: organizations and invitations
-- ---------------------------------------------------------------------
create or replace function app.slugify(txt text) returns text
language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(replace(replace(txt, 'đ', 'd'), 'Đ', 'D'))), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.create_organization(
  p_name text,
  p_industry text default null,
  p_employee_count_range text default null,
  p_is_demo boolean default false
) returns public.organizations
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_base text;
  v_slug text;
  v_org public.organizations;
begin
  if v_uid is null then
    raise exception 'Bạn cần đăng nhập.' using errcode = '42501';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 then
    raise exception 'Tên tổ chức cần ít nhất 2 ký tự.' using errcode = '22023';
  end if;
  if (select count(*) from public.memberships m join public.organizations o on o.id = m.organization_id
       where m.user_id = v_uid and m.role = 'owner' and o.is_demo = p_is_demo) >= (array[20, 3])[1 + p_is_demo::int] then
    raise exception 'Bạn đã đạt giới hạn số tổ chức có thể tạo.' using errcode = 'P0001';
  end if;

  v_base := coalesce(nullif(left(app.slugify(p_name), 40), ''), 'to-chuc');
  v_slug := v_base;
  while exists (select 1 from public.organizations where slug = v_slug) loop
    v_slug := v_base || '-' || substr(md5(random()::text), 1, 5);
  end loop;

  insert into public.organizations (name, slug, industry, employee_count_range, is_demo, created_by)
  values (trim(p_name), v_slug, nullif(trim(p_industry), ''), nullif(p_employee_count_range, ''), p_is_demo, v_uid)
  returning * into v_org;

  insert into public.memberships (organization_id, user_id, role, can_edit_diagnostics, granted_by)
  values (v_org.id, v_uid, 'owner', true, v_uid);

  if p_is_demo then
    perform app.seed_demo(v_org.id);
  end if;
  return v_org;
end $$;

create or replace function public.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.organization_invitations;
begin
  select * into inv from public.organization_invitations
   where id = p_invitation and accepted_at is null and revoked_at is null;
  if not found or lower(inv.email) <> lower(coalesce(auth.jwt()->>'email', '')) then
    raise exception 'Lời mời không tồn tại hoặc không dành cho email này.' using errcode = 'P0001';
  end if;
  insert into public.memberships (organization_id, user_id, role, granted_by)
  values (inv.organization_id, auth.uid(), inv.role, inv.invited_by)
  on conflict (organization_id, user_id) do update set role = excluded.role, revoked_at = null;
  update public.organization_invitations set accepted_at = now() where id = inv.id;
  return inv.organization_id;
end $$;

-- ---------------------------------------------------------------------
-- RPC: chain records saved atomically with their links
-- (security invoker: RLS applies; deferred chain triggers fire at commit)
-- ---------------------------------------------------------------------
create or replace function app.uuid_arr(x uuid[]) returns uuid[]
language sql immutable as $$ select coalesce(x, '{}'::uuid[]) $$;

create or replace function public.save_evidence(
  p_org uuid, p_id uuid, p jsonb, p_resource_ids uuid[] default null, p_finding_ids uuid[] default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_id is null then
    insert into public.evidence (organization_id, title, description, source_type, source_description,
      document_id, data_ref, collected_at, collected_by_employee_id, verification_status, verification_note, basis, created_by)
    values (p_org, p->>'title', nullif(p->>'description',''), p->>'source_type', p->>'source_description',
      nullif(p->>'document_id','')::uuid, nullif(p->'data_ref', 'null'::jsonb),
      coalesce(nullif(p->>'collected_at','')::date, current_date),
      nullif(p->>'collected_by_employee_id','')::uuid,
      coalesce(nullif(p->>'verification_status',''), 'unverified'), nullif(p->>'verification_note',''),
      coalesce(nullif(p->>'basis',''), 'actual'), auth.uid())
    returning id into v_id;
  else
    update public.evidence set
      title = p->>'title', description = nullif(p->>'description',''),
      source_type = p->>'source_type', source_description = p->>'source_description',
      document_id = case when p ? 'document_id' then nullif(p->>'document_id','')::uuid else document_id end,
      data_ref = case when p ? 'data_ref' then nullif(p->'data_ref', 'null'::jsonb) else data_ref end,
      collected_at = coalesce(nullif(p->>'collected_at','')::date, collected_at),
      collected_by_employee_id = nullif(p->>'collected_by_employee_id','')::uuid,
      verification_status = coalesce(nullif(p->>'verification_status',''), verification_status),
      verification_note = nullif(p->>'verification_note',''),
      basis = coalesce(nullif(p->>'basis',''), basis)
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy bằng chứng.' using errcode = 'P0002'; end if;
  end if;

  if p_resource_ids is not null then
    delete from public.evidence_resources where evidence_id = v_id and resource_id <> all(p_resource_ids);
    insert into public.evidence_resources (organization_id, evidence_id, resource_id)
      select p_org, v_id, r from unnest(p_resource_ids) r on conflict do nothing;
  end if;
  if p_finding_ids is not null then
    delete from public.finding_evidence where evidence_id = v_id and finding_id <> all(p_finding_ids);
    insert into public.finding_evidence (organization_id, finding_id, evidence_id)
      select p_org, f, v_id from unnest(p_finding_ids) f on conflict do nothing;
  end if;
  return v_id;
end $$;

create or replace function public.save_finding(
  p_org uuid, p_id uuid, p jsonb, p_evidence_ids uuid[] default null, p_resource_ids uuid[] default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_id is null then
    insert into public.findings (organization_id, title, description, kind, principle, assertion_type, severity,
      location, estimated_impact, impact_amount, impact_basis, responsible_employee_id, department_id, created_by)
    values (p_org, p->>'title', nullif(p->>'description',''), coalesce(nullif(p->>'kind',''),'observation'),
      nullif(p->>'principle','')::smallint, coalesce(nullif(p->>'assertion_type',''),'hypothesis'),
      coalesce(nullif(p->>'severity','')::smallint, 3), nullif(p->>'location',''), nullif(p->>'estimated_impact',''),
      nullif(p->>'impact_amount','')::numeric, nullif(p->>'impact_basis',''),
      nullif(p->>'responsible_employee_id','')::uuid, nullif(p->>'department_id','')::uuid, auth.uid())
    returning id into v_id;
  else
    update public.findings set
      title = p->>'title', description = nullif(p->>'description',''),
      kind = coalesce(nullif(p->>'kind',''), kind), principle = nullif(p->>'principle','')::smallint,
      assertion_type = coalesce(nullif(p->>'assertion_type',''), assertion_type),
      severity = coalesce(nullif(p->>'severity','')::smallint, severity),
      location = nullif(p->>'location',''), estimated_impact = nullif(p->>'estimated_impact',''),
      impact_amount = nullif(p->>'impact_amount','')::numeric, impact_basis = nullif(p->>'impact_basis',''),
      responsible_employee_id = nullif(p->>'responsible_employee_id','')::uuid,
      department_id = nullif(p->>'department_id','')::uuid
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy phát hiện.' using errcode = 'P0002'; end if;
  end if;

  if p_evidence_ids is not null then
    delete from public.finding_evidence where finding_id = v_id and evidence_id <> all(p_evidence_ids);
    insert into public.finding_evidence (organization_id, finding_id, evidence_id)
      select p_org, v_id, e from unnest(p_evidence_ids) e on conflict do nothing;
  end if;
  if p_resource_ids is not null then
    delete from public.finding_resources where finding_id = v_id and resource_id <> all(p_resource_ids);
    insert into public.finding_resources (organization_id, finding_id, resource_id)
      select p_org, v_id, r from unnest(p_resource_ids) r on conflict do nothing;
  end if;
  return v_id;
end $$;

create or replace function public.save_recommendation(
  p_org uuid, p_id uuid, p jsonb, p_finding_ids uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_finding_ids is null or cardinality(p_finding_ids) = 0 then
    raise exception 'Khuyến nghị phải liên kết với ít nhất 1 phát hiện.' using errcode = 'P0001', hint = 'chain.recommendation_requires_finding';
  end if;
  if p_id is null then
    insert into public.recommendations (organization_id, title, description, rationale, expected_benefit, priority,
      effort, responsible_employee_id, due_date, status, created_by)
    values (p_org, p->>'title', p->>'description', nullif(p->>'rationale',''), nullif(p->>'expected_benefit',''),
      coalesce(nullif(p->>'priority','')::smallint, 3), nullif(p->>'effort',''),
      nullif(p->>'responsible_employee_id','')::uuid, nullif(p->>'due_date','')::date,
      coalesce(nullif(p->>'status',''), 'proposed'), auth.uid())
    returning id into v_id;
  else
    update public.recommendations set
      title = p->>'title', description = p->>'description', rationale = nullif(p->>'rationale',''),
      expected_benefit = nullif(p->>'expected_benefit',''),
      priority = coalesce(nullif(p->>'priority','')::smallint, priority), effort = nullif(p->>'effort',''),
      responsible_employee_id = nullif(p->>'responsible_employee_id','')::uuid,
      due_date = nullif(p->>'due_date','')::date, status = coalesce(nullif(p->>'status',''), status)
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy khuyến nghị.' using errcode = 'P0002'; end if;
  end if;

  delete from public.recommendation_findings where recommendation_id = v_id and finding_id <> all(p_finding_ids);
  insert into public.recommendation_findings (organization_id, recommendation_id, finding_id)
    select p_org, v_id, f from unnest(p_finding_ids) f on conflict do nothing;
  return v_id;
end $$;

create or replace function public.save_decision(
  p_org uuid, p_id uuid, p jsonb, p_evidence_ids uuid[] default null, p_recommendation_ids uuid[] default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if p_id is null then
    insert into public.decisions (organization_id, title, description, expected_impact, risk,
      decision_owner_employee_id, decision_date, review_date, status, created_by)
    values (p_org, p->>'title', p->>'description', nullif(p->>'expected_impact',''), nullif(p->>'risk',''),
      nullif(p->>'decision_owner_employee_id','')::uuid, nullif(p->>'decision_date','')::date,
      nullif(p->>'review_date','')::date, coalesce(nullif(p->>'status',''), 'draft'), auth.uid())
    returning id into v_id;
  else
    update public.decisions set
      title = p->>'title', description = p->>'description',
      expected_impact = nullif(p->>'expected_impact',''), risk = nullif(p->>'risk',''),
      decision_owner_employee_id = nullif(p->>'decision_owner_employee_id','')::uuid,
      decision_date = nullif(p->>'decision_date','')::date, review_date = nullif(p->>'review_date','')::date,
      status = coalesce(nullif(p->>'status',''), status)
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy quyết định.' using errcode = 'P0002'; end if;
  end if;

  if p_evidence_ids is not null then
    delete from public.decision_evidence where decision_id = v_id and evidence_id <> all(p_evidence_ids);
    insert into public.decision_evidence (organization_id, decision_id, evidence_id)
      select p_org, v_id, e from unnest(p_evidence_ids) e on conflict do nothing;
  end if;
  if p_recommendation_ids is not null then
    delete from public.decision_recommendations where decision_id = v_id and recommendation_id <> all(p_recommendation_ids);
    insert into public.decision_recommendations (organization_id, decision_id, recommendation_id)
      select p_org, v_id, r from unnest(p_recommendation_ids) r on conflict do nothing;
  end if;
  return v_id;
end $$;

-- Register an employee as a critical-personnel resource (Module 1 ↔ Module 2)
create or replace function public.register_employee_as_resource(p_employee uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  e public.employees;
  v_res uuid;
begin
  select * into e from public.employees where id = p_employee;
  if not found then raise exception 'Không tìm thấy nhân sự.' using errcode = 'P0002'; end if;
  if e.resource_id is not null then return e.resource_id; end if;
  insert into public.resources (organization_id, name, category, description, owner_employee_id, department_id,
                                importance_level, dependency_level, replacement_difficulty, created_by)
  values (e.organization_id, e.full_name || coalesce(' — ' || e.title, ''), 'personnel',
          'Đăng ký từ danh sách nhân sự.', e.id, e.department_id, 4, 4, 4, auth.uid())
  returning id into v_res;
  update public.employees set resource_id = v_res where id = e.id;
  return v_res;
end $$;

grant execute on function public.create_organization, public.accept_invitation, public.save_evidence,
  public.save_finding, public.save_recommendation, public.save_decision, public.register_employee_as_resource
  to authenticated;

revoke execute on function public.create_organization, public.accept_invitation, public.save_evidence,
  public.save_finding, public.save_recommendation, public.save_decision, public.register_employee_as_resource
  from anon, public;
