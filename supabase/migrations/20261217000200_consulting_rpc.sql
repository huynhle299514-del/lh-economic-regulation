-- =====================================================================
-- Phase 3 · Migration 2: consulting workflow functions
-- All state changes that cross tenants (LH ↔ client) or grant/revoke
-- access run here, with explicit permission checks, so the app never
-- needs the service-role key.
-- =====================================================================

-- extra guard: a project can never be moved to another client or consultancy
create or replace function app.trg_project_guard() returns trigger language plpgsql as $$
begin
  if new.organization_id <> old.organization_id or new.consultancy_org_id <> old.consultancy_org_id
     or new.client_id <> old.client_id then
    raise exception 'Không thể chuyển dự án sang khách hàng khác.' using errcode = 'P0001';
  end if;
  if current_setting('app.handover', true) is distinct from 'on' then
    if old.status = 'closed' then
      raise exception 'Dự án đã bàn giao, không thể sửa.' using errcode = 'P0001';
    end if;
    if new.status = 'closed' or new.stage = 'handover' then
      raise exception 'Dùng chức năng Bàn giao để đóng dự án.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- The five LH Services packages (editable afterwards; no invented prices)
-- ---------------------------------------------------------------------
create or replace function app.seed_service_packages(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.service_packages (organization_id, code, name, name_en, description, default_duration_days, includes_audit, deliverable_templates, sort)
  values
  (p_org, 'BIA', 'Kiểm toán Thông tin Doanh nghiệp', 'Business Information Audit',
   'Chẩn đoán 1–2 tuần: hiểu thực trạng thông tin, tài sản số, bằng chứng và rủi ro trước khi đề xuất thay đổi. Kiểm toán thực tế, không áp đặt trạng thái lý tưởng.',
   14, true,
   '[{"title":"Biên bản khởi động và phạm vi","stage":"discovery"},
     {"title":"Danh mục tài sản số hiện có","stage":"discovery"},
     {"title":"Sổ đăng ký bằng chứng","stage":"diagnosis"},
     {"title":"Báo cáo chẩn đoán (5 chương)","stage":"diagnosis"},
     {"title":"Lộ trình cải tiến ưu tiên","stage":"architecture"},
     {"title":"Biên bản bàn giao","stage":"handover"}]'::jsonb, 1),
  (p_org, 'IMS', 'Hệ thống Quản lý Thông tin', 'Information Management System',
   'Tổ chức lại nơi lưu trữ, quy ước và quyền truy cập thông tin dựa trên công cụ khách hàng đang dùng.',
   45, false,
   '[{"title":"Kiến trúc thông tin đề xuất","stage":"architecture"},
     {"title":"Cấu trúc lưu trữ và quy ước đặt tên","stage":"implementation"},
     {"title":"Hướng dẫn vận hành","stage":"verification"},
     {"title":"Biên bản bàn giao","stage":"handover"}]'::jsonb, 2),
  (p_org, 'KPS', 'Hệ thống Bảo tồn Tri thức', 'Knowledge Preservation System',
   'Ghi lại tri thức trọng yếu đang nằm trong đầu một vài người, để doanh nghiệp không phụ thuộc vào một cá nhân.',
   45, false,
   '[{"title":"Bản đồ tri thức trọng yếu","stage":"diagnosis"},
     {"title":"Kho tri thức và quy trình cập nhật","stage":"implementation"},
     {"title":"Kiểm tra chuyển giao cho người kế nhiệm","stage":"verification"},
     {"title":"Biên bản bàn giao","stage":"handover"}]'::jsonb, 3),
  (p_org, 'EDS', 'Hệ thống Bằng chứng & Quyết định', 'Evidence & Decision System',
   'Thiết lập chuỗi Phát hiện → Bằng chứng → Khuyến nghị → Quyết định → Kết quả trong vận hành hằng ngày.',
   30, false,
   '[{"title":"Sổ đăng ký bằng chứng","stage":"diagnosis"},
     {"title":"Quy trình ra quyết định có bằng chứng","stage":"architecture"},
     {"title":"Bảng theo dõi quyết định và kết quả","stage":"implementation"},
     {"title":"Biên bản bàn giao","stage":"handover"}]'::jsonb, 4),
  (p_org, 'AIBOS', 'Hệ điều hành Doanh nghiệp có AI', 'AI-enabled Business Operating System',
   'Đưa AI vào vận hành trên nền dữ liệu và bằng chứng đã chuẩn hóa, có con người phê duyệt.',
   90, false,
   '[{"title":"Đánh giá mức sẵn sàng dữ liệu","stage":"diagnosis"},
     {"title":"Kiến trúc vận hành có AI","stage":"architecture"},
     {"title":"Triển khai thí điểm","stage":"implementation"},
     {"title":"Đánh giá kết quả thí điểm","stage":"verification"},
     {"title":"Biên bản bàn giao","stage":"handover"}]'::jsonb, 5)
  on conflict (organization_id, code) do nothing;
end $$;
revoke execute on function app.seed_service_packages from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- create_organization gains a kind (business | consultancy)
-- ---------------------------------------------------------------------
drop function if exists public.create_organization(text, text, text, boolean);
create or replace function public.create_organization(
  p_name text,
  p_industry text default null,
  p_employee_count_range text default null,
  p_is_demo boolean default false,
  p_kind text default 'business'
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
  if p_kind not in ('business','consultancy') or (p_kind = 'consultancy' and p_is_demo) then
    raise exception 'Loại tổ chức không hợp lệ.' using errcode = '22023';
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

  insert into public.organizations (name, slug, kind, industry, employee_count_range, is_demo, created_by)
  values (trim(p_name), v_slug, p_kind, nullif(trim(p_industry), ''), nullif(p_employee_count_range, ''), p_is_demo, v_uid)
  returning * into v_org;

  insert into public.memberships (organization_id, user_id, role, can_edit_diagnostics, granted_by)
  values (v_org.id, v_uid, 'owner', true, v_uid);

  if p_kind = 'consultancy' then
    perform app.seed_service_packages(v_org.id);
  end if;
  if p_is_demo then
    perform app.seed_demo(v_org.id);
  end if;
  return v_org;
end $$;

-- ---------------------------------------------------------------------
-- Internal: give an LH staff member time-boxed consultant access
-- ---------------------------------------------------------------------
create or replace function app.grant_consultant(p_client_org uuid, p_user uuid, p_project uuid, p_until timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.memberships (organization_id, user_id, role, project_id, expires_at, granted_by)
  values (p_client_org, p_user, 'consultant', p_project, p_until, auth.uid())
  on conflict (organization_id, user_id) do update
    set revoked_at = null,
        project_id = coalesce(excluded.project_id, public.memberships.project_id),
        expires_at = greatest(coalesce(public.memberships.expires_at, excluded.expires_at), excluded.expires_at),
        granted_by = excluded.granted_by
    where public.memberships.role = 'consultant';
  insert into public.access_events (organization_id, user_id, project_id, action, detail)
  values (p_client_org, p_user, p_project, 'grant', 'Cấp quyền tư vấn viên đến ' || to_char(p_until at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY'));
end $$;
revoke execute on function app.grant_consultant from public, anon, authenticated;

-- Revoke unless the user still works on another open project of this client
create or replace function app.revoke_consultant(p_client_org uuid, p_user uuid, p_project uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.project_members pm join public.projects p on p.id = pm.project_id
             where pm.organization_id = p_client_org and pm.user_id = p_user and pm.removed_at is null
               and p.status in ('active','on_hold') and p.id <> coalesce(p_project, '00000000-0000-0000-0000-000000000000'::uuid)) then
    return false;
  end if;
  update public.memberships set revoked_at = now()
   where organization_id = p_client_org and user_id = p_user and role = 'consultant' and revoked_at is null;
  if found then
    insert into public.access_events (organization_id, user_id, project_id, action, detail)
    values (p_client_org, p_user, p_project, 'revoke', p_reason);
    return true;
  end if;
  return false;
end $$;
revoke execute on function app.revoke_consultant from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Lead → client: creates the client workspace (a separate tenant)
-- ---------------------------------------------------------------------
create or replace function public.convert_lead(p_lead uuid, p_owner_email text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_lead public.leads;
  v_base text; v_slug text;
  v_org uuid; v_client uuid;
begin
  select * into v_lead from public.leads where id = p_lead;
  if not found or not app.is_lh_staff(v_lead.organization_id) then
    raise exception 'Bạn không có quyền chuyển đổi khách hàng tiềm năng này.' using errcode = '42501';
  end if;
  if v_lead.client_id is not null then
    raise exception 'Khách hàng tiềm năng này đã được chuyển đổi.' using errcode = 'P0001';
  end if;
  if nullif(trim(p_owner_email), '') is not null and trim(p_owner_email) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Email chủ doanh nghiệp không hợp lệ.' using errcode = '22023';
  end if;

  v_base := coalesce(nullif(left(app.slugify(v_lead.company_name), 40), ''), 'khach-hang');
  v_slug := v_base;
  while exists (select 1 from public.organizations where slug = v_slug) loop
    v_slug := v_base || '-' || substr(md5(random()::text), 1, 5);
  end loop;
  insert into public.organizations (name, slug, kind, industry, created_by)
  values (trim(v_lead.company_name), v_slug, 'business', v_lead.industry, auth.uid())
  returning id into v_org;

  insert into public.clients (organization_id, name, contact_name, phone, email, industry, client_org_id, created_by)
  values (v_lead.organization_id, trim(v_lead.company_name), v_lead.contact_name, v_lead.phone, v_lead.email,
          v_lead.industry, v_org, auth.uid())
  returning id into v_client;

  update public.leads set stage = 'won', client_id = v_client where id = p_lead;

  -- the converting consultant may prepare the workspace for 60 days before a project starts
  perform app.grant_consultant(v_org, auth.uid(), null, now() + interval '60 days');

  if nullif(trim(p_owner_email), '') is not null then
    insert into public.organization_invitations (organization_id, email, role, invited_by)
    values (v_org, lower(trim(p_owner_email)), 'owner', auth.uid());
  end if;
  return v_client;
end $$;

-- invite the business owner later (owner role only through this path)
create or replace function public.invite_client_owner(p_client uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.clients;
begin
  select * into v_c from public.clients where id = p_client;
  if not found or not app.is_lh_staff(v_c.organization_id) or v_c.client_org_id is null
     or not app.is_consultant(v_c.client_org_id) then
    raise exception 'Bạn không có quyền mời cho khách hàng này.' using errcode = '42501';
  end if;
  if trim(coalesce(p_email,'')) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Email không hợp lệ.' using errcode = '22023';
  end if;
  if exists (select 1 from public.memberships where organization_id = v_c.client_org_id and role = 'owner' and revoked_at is null) then
    raise exception 'Doanh nghiệp này đã có Chủ sở hữu; Chủ sở hữu tự mời thêm người dùng.' using errcode = 'P0001';
  end if;
  insert into public.organization_invitations (organization_id, email, role, invited_by)
  values (v_c.client_org_id, lower(trim(p_email)), 'owner', auth.uid())
  on conflict do nothing;
end $$;

-- ---------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------
create or replace function public.create_project(
  p_client uuid, p_package uuid, p_name text, p_scope text default null, p_objectives text default null,
  p_budget numeric default null, p_start date default current_date, p_end date default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_c public.clients;
  v_pkg public.service_packages;
  v_id uuid;
  v_until timestamptz;
  v_steps text[] := array[
    'Tiếp nhận khách hàng', 'Hiểu môi trường kinh doanh hiện tại', 'Hiểu định hướng số hóa của khách hàng',
    'Kiểm kê tài sản số hiện có', 'Quan sát và khám phá', 'Thu thập bằng chứng', 'Phân tích và kiểm chứng',
    'Báo cáo chẩn đoán', 'Lộ trình cải tiến ưu tiên', 'Bàn giao cho khách hàng'];
begin
  select * into v_c from public.clients where id = p_client;
  if not found or not app.is_lh_staff(v_c.organization_id) then
    raise exception 'Bạn không có quyền tạo dự án cho khách hàng này.' using errcode = '42501';
  end if;
  if v_c.client_org_id is null then
    raise exception 'Khách hàng chưa có không gian làm việc.' using errcode = 'P0001';
  end if;
  select * into v_pkg from public.service_packages where id = p_package and organization_id = v_c.organization_id;
  if not found or not v_pkg.active then
    raise exception 'Gói dịch vụ không hợp lệ hoặc đã ngừng.' using errcode = 'P0001';
  end if;
  if p_end is not null and p_end < p_start then
    raise exception 'Ngày kết thúc phải sau ngày bắt đầu.' using errcode = '22023';
  end if;

  insert into public.projects (organization_id, consultancy_org_id, client_id, service_package_id, name, scope, objectives,
                               budget, start_date, end_date, created_by)
  values (v_c.client_org_id, v_c.organization_id, v_c.id, v_pkg.id, trim(p_name), nullif(trim(p_scope),''),
          nullif(trim(p_objectives),''), p_budget, coalesce(p_start, current_date),
          coalesce(p_end, coalesce(p_start, current_date) + v_pkg.default_duration_days), auth.uid())
  returning id into v_id;

  v_until := (coalesce(p_end, coalesce(p_start, current_date) + v_pkg.default_duration_days) + 30)::timestamptz;
  perform app.grant_consultant(v_c.client_org_id, auth.uid(), v_id, v_until);
  insert into public.project_members (organization_id, project_id, user_id, project_role, added_by)
  values (v_c.client_org_id, v_id, auth.uid(), 'lead', auth.uid());

  insert into public.project_deliverables (organization_id, project_id, title, stage, sort)
  select v_c.client_org_id, v_id, t->>'title', coalesce(t->>'stage', 'diagnosis'), (ord)::smallint
    from jsonb_array_elements(v_pkg.deliverable_templates) with ordinality as x(t, ord);

  if v_pkg.includes_audit then
    insert into public.audit_steps (organization_id, project_id, step_no, name)
    select v_c.client_org_id, v_id, n, v_steps[n] from generate_series(1, 10) n;
  end if;

  update public.clients set status = 'active' where id = v_c.id;
  return v_id;
end $$;

create or replace function app.can_manage_project(p public.projects) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.has_role(p.consultancy_org_id, array['owner','admin'])
      or exists (select 1 from public.project_members pm
                 where pm.project_id = p.id and pm.user_id = auth.uid() and pm.project_role = 'lead' and pm.removed_at is null);
$$;

create or replace function public.assign_consultant(p_project uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.projects;
begin
  select * into v_p from public.projects where id = p_project;
  if not found or not app.can_manage_project(v_p) then
    raise exception 'Chỉ trưởng dự án hoặc quản trị LH được phân công.' using errcode = '42501';
  end if;
  if v_p.status not in ('active','on_hold') then
    raise exception 'Dự án đã đóng.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.memberships where organization_id = v_p.consultancy_org_id and user_id = p_user
                   and role in ('owner','admin','consultant') and revoked_at is null) then
    raise exception 'Người này không phải tư vấn viên của LH.' using errcode = 'P0001';
  end if;
  perform app.grant_consultant(v_p.organization_id, p_user, v_p.id, (coalesce(v_p.end_date, current_date) + 30)::timestamptz);
  insert into public.project_members (organization_id, project_id, user_id, project_role, added_by)
  values (v_p.organization_id, v_p.id, p_user, 'consultant', auth.uid())
  on conflict (project_id, user_id) do update set removed_at = null;
end $$;

create or replace function public.remove_consultant(p_project uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.projects;
begin
  select * into v_p from public.projects where id = p_project;
  if not found or not app.can_manage_project(v_p) then
    raise exception 'Chỉ trưởng dự án hoặc quản trị LH được thay đổi đội ngũ.' using errcode = '42501';
  end if;
  if exists (select 1 from public.project_members where project_id = p_project and user_id = p_user and project_role = 'lead' and removed_at is null) then
    raise exception 'Không thể gỡ trưởng dự án.' using errcode = 'P0001';
  end if;
  update public.project_members set removed_at = now() where project_id = p_project and user_id = p_user and removed_at is null;
  perform app.revoke_consultant(v_p.organization_id, p_user, p_project, 'Gỡ khỏi dự án');
end $$;

-- Business Owner Mode: allow a client user to edit diagnostic records
create or replace function public.set_diagnostic_edit(p_org uuid, p_user uuid, p_allow boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.has_role(p_org, array['owner','consultant']) then
    raise exception 'Chỉ tư vấn viên hoặc Chủ sở hữu được cấp quyền này.' using errcode = '42501';
  end if;
  update public.memberships set can_edit_diagnostics = p_allow
   where organization_id = p_org and user_id = p_user and role in ('owner','admin','editor') and revoked_at is null;
  if not found then
    raise exception 'Không tìm thấy người dùng phù hợp.' using errcode = 'P0001';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Diagnostic Report: a versioned snapshot built from stored records
-- Chapters (spec §5 A): 1 Executive Summary · 2 Information Landscape ·
-- 3 Gap & Risk Assessment · 4 Evidence Register · 5 Improvement Roadmap
-- ---------------------------------------------------------------------
create or replace function app.report_content(p_project uuid, p_summary text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_p public.projects; v_org uuid;
  v_findings jsonb; v_evidence jsonb; v_recs jsonb; v_res jsonb; v_docs jsonb; v_pdocs jsonb;
  v_pkg text; v_client text;
begin
  select * into v_p from public.projects where id = p_project;
  v_org := v_p.organization_id;
  select name into v_pkg from public.service_packages where id = v_p.service_package_id;
  select name into v_client from public.organizations where id = v_org;

  with f as (
    select f.* from public.findings f
    where f.organization_id = v_org and f.project_id = p_project and f.archived_at is null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', f.id, 'code', f.code, 'title', f.title, 'kind', f.kind, 'severity', f.severity,
      'assertion_type', f.assertion_type, 'status', f.status, 'description', f.description,
      'evidence', (select coalesce(jsonb_agg(e.code order by e.code), '[]'::jsonb)
                     from public.finding_evidence fe join public.evidence e on e.id = fe.evidence_id
                    where fe.finding_id = f.id and e.archived_at is null))
      order by f.severity desc, f.code), '[]'::jsonb)
    into v_findings from f;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'code', e.code, 'title', e.title, 'source_type', e.source_type,
      'source_description', e.source_description, 'verification_status', e.verification_status,
      'collected_at', e.collected_at, 'basis', e.basis) order by e.code), '[]'::jsonb)
    into v_evidence
    from public.evidence e
   where e.organization_id = v_org and e.archived_at is null
     and (e.project_id = p_project
          or exists (select 1 from public.finding_evidence fe join public.findings f on f.id = fe.finding_id
                     where fe.evidence_id = e.id and f.project_id = p_project and f.archived_at is null));

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'code', r.code, 'title', r.title, 'description', r.description, 'priority', r.priority,
      'effort', r.effort, 'status', r.status, 'due_date', r.due_date, 'expected_benefit', r.expected_benefit,
      'findings', (select coalesce(jsonb_agg(f.code order by f.code), '[]'::jsonb)
                     from public.recommendation_findings rf join public.findings f on f.id = rf.finding_id
                    where rf.recommendation_id = r.id))
      order by r.priority desc, r.code), '[]'::jsonb)
    into v_recs
    from public.recommendations r
   where r.organization_id = v_org and r.archived_at is null
     and (r.project_id = p_project
          or exists (select 1 from public.recommendation_findings rf join public.findings f on f.id = rf.finding_id
                     where rf.recommendation_id = r.id and f.project_id = p_project and f.archived_at is null));

  select coalesce(jsonb_agg(jsonb_build_object('category', x.category, 'label', x.label_vi, 'count', x.n,
                                               'critical', x.critical) order by x.sort_order), '[]'::jsonb)
    into v_res
    from (select r.category, c.label_vi, c.sort_order, count(*) n,
                 count(*) filter (where r.importance_level >= 4 and r.dependency_level >= 4) critical
            from public.resources r join public.resource_categories c on c.key = r.category
           where r.organization_id = v_org and r.archived_at is null
           group by r.category, c.label_vi, c.sort_order) x;

  select jsonb_build_object(
           'total', count(*),
           'by_type', coalesce((select jsonb_object_agg(doc_type, n) from (
                                  select doc_type, count(*) n from public.documents
                                   where organization_id = v_org and archived_at is null group by doc_type) t), '{}'::jsonb),
           'outdated', count(*) filter (where valid_until < current_date),
           'never_reviewed', count(*) filter (where last_reviewed_at is null),
           'systems', coalesce((select jsonb_agg(distinct source_system) from public.documents
                                 where organization_id = v_org and archived_at is null and source_system is not null), '[]'::jsonb))
    into v_docs
    from public.documents where organization_id = v_org and archived_at is null;

  select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'title', d.title, 'doc_type', d.doc_type,
                                               'source_system', d.source_system, 'valid_until', d.valid_until) order by d.code), '[]'::jsonb)
    into v_pdocs from public.documents d
   where d.organization_id = v_org and d.project_id = p_project and d.archived_at is null;

  return jsonb_build_object(
    'project', jsonb_build_object('code', v_p.code, 'name', v_p.name, 'package', v_pkg, 'client', v_client,
                                  'stage', v_p.stage, 'start_date', v_p.start_date, 'end_date', v_p.end_date),
    'chapters', jsonb_build_array(
      jsonb_build_object('no', 1, 'key', 'executive_summary', 'title', 'Tóm tắt điều hành', 'title_en', 'Executive Summary',
        'summary', p_summary,
        'stats', jsonb_build_object(
          'findings', jsonb_array_length(v_findings),
          'high_severity', (select count(*) from jsonb_array_elements(v_findings) x where (x->>'severity')::int >= 4),
          'hypotheses', (select count(*) from jsonb_array_elements(v_findings) x where x->>'assertion_type' = 'hypothesis'),
          'evidence', jsonb_array_length(v_evidence),
          'evidence_verified', (select count(*) from jsonb_array_elements(v_evidence) x where x->>'verification_status' = 'verified'),
          'recommendations', jsonb_array_length(v_recs))),
      jsonb_build_object('no', 2, 'key', 'information_landscape', 'title', 'Bức tranh thông tin', 'title_en', 'Information Landscape',
        'resources', v_res, 'documents', v_docs, 'project_documents', v_pdocs),
      jsonb_build_object('no', 3, 'key', 'gap_risk', 'title', 'Đánh giá khoảng trống và rủi ro', 'title_en', 'Gap & Risk Assessment',
        'findings', v_findings),
      jsonb_build_object('no', 4, 'key', 'evidence_register', 'title', 'Sổ đăng ký bằng chứng', 'title_en', 'Evidence Register',
        'evidence', v_evidence),
      jsonb_build_object('no', 5, 'key', 'roadmap', 'title', 'Lộ trình cải tiến', 'title_en', 'Improvement Roadmap',
        'recommendations', v_recs)));
end $$;

create or replace function public.generate_report(p_project uuid, p_summary text default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_p public.projects; v_id uuid; v_ver int;
begin
  select * into v_p from public.projects where id = p_project;
  if not found or not app.is_consultant(v_p.organization_id) then
    raise exception 'Chỉ tư vấn viên của dự án được tạo báo cáo.' using errcode = '42501';
  end if;
  if v_p.status = 'closed' then
    raise exception 'Dự án đã bàn giao.' using errcode = 'P0001';
  end if;
  select coalesce(max(version), 0) + 1 into v_ver from public.reports where project_id = p_project;
  insert into public.reports (organization_id, project_id, title, version, executive_summary, content, generated_by)
  values (v_p.organization_id, p_project, 'Báo cáo chẩn đoán · ' || v_p.name, v_ver, nullif(trim(p_summary), ''),
          app.report_content(p_project, nullif(trim(p_summary), '')), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- Publishing shares the snapshot and the records it cites with the client,
-- and submits the matching "diagnostic report" deliverable.
create or replace function public.publish_report(p_report uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.reports;
begin
  select * into v_r from public.reports where id = p_report;
  if not found or not app.is_consultant(v_r.organization_id) then
    raise exception 'Chỉ tư vấn viên được phát hành báo cáo.' using errcode = '42501';
  end if;
  if v_r.status <> 'draft' then
    raise exception 'Báo cáo này đã được phát hành.' using errcode = 'P0001';
  end if;
  update public.reports set status = 'superseded' where project_id = v_r.project_id and status = 'published';
  update public.reports set status = 'published', published_at = now(), published_by = auth.uid() where id = p_report;

  update public.findings set visibility = 'client'
   where organization_id = v_r.organization_id
     and id in (select (x->>'id')::uuid from jsonb_array_elements(v_r.content->'chapters'->2->'findings') x);
  update public.evidence set visibility = 'client'
   where organization_id = v_r.organization_id
     and id in (select (x->>'id')::uuid from jsonb_array_elements(v_r.content->'chapters'->3->'evidence') x);
  update public.recommendations set visibility = 'client'
   where organization_id = v_r.organization_id
     and id in (select (x->>'id')::uuid from jsonb_array_elements(v_r.content->'chapters'->4->'recommendations') x);

  update public.project_deliverables set report_id = p_report, status = 'submitted', submitted_at = now()
   where id = (select id from public.project_deliverables
                where project_id = v_r.project_id and status in ('planned','in_progress','submitted')
                  and title ilike '%báo cáo chẩn đoán%'
                order by sort limit 1);
end $$;

create or replace function public.accept_deliverable(p_deliverable uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_d public.project_deliverables;
begin
  select * into v_d from public.project_deliverables where id = p_deliverable;
  if not found or not app.has_role(v_d.organization_id, array['owner','admin']) then
    raise exception 'Chỉ Chủ sở hữu hoặc Quản trị của doanh nghiệp được nghiệm thu.' using errcode = '42501';
  end if;
  if v_d.status <> 'submitted' then
    raise exception 'Chỉ nghiệm thu được sản phẩm đã gửi.' using errcode = 'P0001';
  end if;
  update public.project_deliverables set status = 'accepted', accepted_at = now(), accepted_by = auth.uid() where id = p_deliverable;
end $$;

-- ---------------------------------------------------------------------
-- Handover: close the project and revoke consultant access in one step
-- ---------------------------------------------------------------------
create or replace function public.handover_project(p_project uuid, p_note text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_p public.projects;
  v_open int;
  v_revoked int := 0;
  r record;
begin
  select * into v_p from public.projects where id = p_project for update;
  if not found or not app.can_manage_project(v_p) then
    raise exception 'Chỉ trưởng dự án hoặc quản trị LH được bàn giao.' using errcode = '42501';
  end if;
  if v_p.status = 'closed' then
    raise exception 'Dự án đã được bàn giao.' using errcode = 'P0001';
  end if;
  if char_length(trim(coalesce(p_note, ''))) < 5 then
    raise exception 'Ghi rõ nội dung bàn giao.' using errcode = '22023';
  end if;
  select count(*) into v_open from public.project_deliverables
   where project_id = p_project and status not in ('accepted','waived');
  if v_open > 0 then
    raise exception 'Còn % sản phẩm chưa được khách hàng nghiệm thu hoặc miễn trừ.', v_open using errcode = 'P0001';
  end if;

  perform set_config('app.handover', 'on', true);
  update public.projects set stage = 'handover', status = 'closed', closed_at = now(), handover_note = trim(p_note)
   where id = p_project;
  perform set_config('app.handover', 'off', true);

  update public.audit_steps set status = 'done' where project_id = p_project and step_no = 10 and status <> 'done';
  update public.project_members set removed_at = now() where project_id = p_project and removed_at is null;

  insert into public.access_events (organization_id, user_id, project_id, action, detail)
  values (v_p.organization_id, auth.uid(), p_project, 'handover', trim(p_note));

  for r in select user_id from public.memberships
            where organization_id = v_p.organization_id and role = 'consultant' and revoked_at is null loop
    if app.revoke_consultant(v_p.organization_id, r.user_id, p_project, 'Thu hồi khi bàn giao dự án ' || v_p.code) then
      v_revoked := v_revoked + 1;
    end if;
  end loop;

  if not exists (select 1 from public.projects where client_id = v_p.client_id and status in ('active','on_hold')) then
    update public.clients set status = 'inactive' where id = v_p.client_id;
  end if;
  return v_revoked;
end $$;

-- ---------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------
revoke execute on function public.create_organization, public.convert_lead, public.invite_client_owner,
  public.create_project, public.assign_consultant, public.remove_consultant, public.set_diagnostic_edit,
  public.generate_report, public.publish_report, public.accept_deliverable, public.handover_project
  from public, anon;
grant execute on function public.create_organization, public.convert_lead, public.invite_client_owner,
  public.create_project, public.assign_consultant, public.remove_consultant, public.set_diagnostic_edit,
  public.generate_report, public.publish_report, public.accept_deliverable, public.handover_project
  to authenticated;
grant execute on function app.report_content, app.can_manage_project to authenticated;

-- A client may read the service package its own project was sold under.
create policy service_packages_select_client on public.service_packages for select to authenticated
  using (exists (select 1 from public.projects p where p.service_package_id = service_packages.id and app.is_member(p.organization_id)));
