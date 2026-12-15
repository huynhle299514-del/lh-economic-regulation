-- =====================================================================
-- Phase 4: analyzers (candidate generators), recording and human review
--
-- Candidates are computed from stored records with the caller's rights
-- (security invoker, so RLS keeps every organization isolated). Each claim
-- carries the source records it rests on and the exact figures it quotes;
-- the app re-checks every number, date, code and quoted title in the claim
-- text against those figures before anything is saved.
-- =====================================================================

-- Vietnamese number formatting used inside claim text
create or replace function app.vn_num(n numeric, d integer default 0) returns text
language sql immutable set search_path = '' as $$
  select case when n is null then null else
    replace(replace(replace(to_char(round(n, d),
      case when d = 0 then 'FM999,999,999,999,990' else 'FM999,999,999,999,990.' || repeat('0', d) end),
      ',', '~'), '.', ','), '~', '.') end;
$$;
create or replace function app.vn_money(n numeric) returns text language sql immutable set search_path = '' as $$
  select app.vn_num(n, 0) || ' ₫';
$$;
create or replace function app.vn_pct(ratio numeric) returns text language sql immutable set search_path = '' as $$
  select app.vn_num(ratio * 100, 1) || '%';
$$;
create or replace function app.vn_date(d date) returns text language sql immutable set search_path = '' as $$
  select to_char(d, 'DD/MM/YYYY');
$$;
create or replace function app.src(t text, i uuid) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('type', t, 'id', i);
$$;
create or replace function app.claim(p_text text, p_sources jsonb, p_figures jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('text', p_text, 'sources', p_sources, 'figures', p_figures);
$$;
create or replace function app.finding_proposal(p_kind text, p_principle integer, p_severity integer) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('action', 'finding', 'finding_kind', p_kind, 'principle', p_principle, 'severity', p_severity);
$$;

-- ---------------------------------------------------------------------
-- Candidate generator
-- ---------------------------------------------------------------------
create or replace function public.ai_candidates(p_org uuid, p_analysis text, p_project uuid default null)
returns table (fingerprint text, title text, body text, severity smallint, confidence numeric, claims jsonb, proposal jsonb)
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_m1 date; v_m0 date;
begin
  if not app.is_member(p_org) then
    raise exception 'Không có quyền truy cập tổ chức này.' using errcode = '42501';
  end if;

  -- ------------------------------------------------------------- duplicates
  if p_analysis = 'duplicate' then
    return query
    with pairs as (
      select a.id as a_id, a.code as a_code, a.title as a_title, b.id as b_id, b.code as b_code, b.title as b_title,
             (a.content_hash is not null and a.content_hash = b.content_hash) as same_hash,
             extensions.similarity(lower(extensions.unaccent(a.title)), lower(extensions.unaccent(b.title))) as sim
        from public.documents a
        join public.documents b on b.organization_id = a.organization_id and a.id < b.id
       where a.organization_id = p_org and a.archived_at is null and b.archived_at is null
    )
    select 'duplicate:document:' || p.a_id || ':' || p.b_id,
           'Tài liệu có thể trùng lặp: ' || p.a_code || ' và ' || p.b_code,
           null::text, 2::smallint,
           case when p.same_hash then 0.95 else round(p.sim::numeric, 2) end,
           jsonb_build_array(app.claim(
             case when p.same_hash
               then format('%s "%s" và %s "%s" có cùng mã băm nội dung tệp.', p.a_code, p.a_title, p.b_code, p.b_title)
               else format('%s "%s" và %s "%s" có tiêu đề giống nhau %s.', p.a_code, p.a_title, p.b_code, p.b_title,
                           app.vn_pct(p.sim::numeric)) end,
             jsonb_build_array(app.src('document', p.a_id), app.src('document', p.b_id)),
             jsonb_build_object('a', p.a_code, 'b', p.b_code, 'a_title', p.a_title, 'b_title', p.b_title,
                                'similarity', round(p.sim::numeric, 3)))),
           app.finding_proposal('duplicate_information', null, 2)
      from pairs p
     where p.same_hash or p.sim >= 0.6
     order by p.same_hash desc, p.sim desc
     limit 30;

    return query
    with parties as (
      select 'supplier'::text as t, s.id, s.code, s.name, nullif(trim(s.tax_code), '') as tax
        from public.suppliers s where s.organization_id = p_org and s.archived_at is null
      union all
      select 'customer', c.id, c.code, c.name, nullif(trim(c.tax_code), '')
        from public.customers c where c.organization_id = p_org and c.archived_at is null
    ), pairs as (
      select a.t, a.id as a_id, a.code as a_code, a.name as a_name, b.id as b_id, b.code as b_code, b.name as b_name,
             (a.tax is not null and a.tax = b.tax) as same_tax, a.tax,
             extensions.similarity(lower(extensions.unaccent(a.name)), lower(extensions.unaccent(b.name))) as sim
        from parties a join parties b on b.t = a.t and a.id < b.id
    )
    select 'duplicate:' || p.t || ':' || p.a_id || ':' || p.b_id,
           (case p.t when 'supplier' then 'Nhà cung cấp' else 'Khách hàng' end) || ' có thể bị nhập hai lần: '
             || p.a_code || ' và ' || p.b_code,
           null::text, 2::smallint,
           case when p.same_tax then 0.95 else round(p.sim::numeric, 2) end,
           jsonb_build_array(app.claim(
             case when p.same_tax
               then format('%s "%s" và %s "%s" có cùng mã số thuế "%s".', p.a_code, p.a_name, p.b_code, p.b_name, p.tax)
               else format('%s "%s" và %s "%s" có tên giống nhau %s.', p.a_code, p.a_name, p.b_code, p.b_name,
                           app.vn_pct(p.sim::numeric)) end,
             jsonb_build_array(app.src(p.t, p.a_id), app.src(p.t, p.b_id)),
             jsonb_build_object('a', p.a_code, 'b', p.b_code, 'a_name', p.a_name, 'b_name', p.b_name,
                                'tax', p.tax, 'similarity', round(p.sim::numeric, 3)))),
           app.finding_proposal('duplicate_information', null, 2)
      from pairs p
     where p.same_tax or p.sim >= 0.8
     limit 30;

    return query
    with pairs as (
      select a.id as a_id, a.code as a_code, a.name as a_name, b.id as b_id, b.code as b_code, b.name as b_name,
             extensions.similarity(lower(extensions.unaccent(a.name)), lower(extensions.unaccent(b.name))) as sim
        from public.products a
        join public.products b on b.organization_id = a.organization_id and a.id < b.id and a.unit = b.unit
       where a.organization_id = p_org and a.archived_at is null and b.archived_at is null
    )
    select 'duplicate:product:' || p.a_id || ':' || p.b_id,
           'Mặt hàng có thể trùng: ' || p.a_code || ' và ' || p.b_code,
           null::text, 2::smallint, round(p.sim::numeric, 2),
           jsonb_build_array(app.claim(
             format('%s "%s" và %s "%s" cùng đơn vị tính và có tên giống nhau %s.', p.a_code, p.a_name, p.b_code,
                    p.b_name, app.vn_pct(p.sim::numeric)),
             jsonb_build_array(app.src('product', p.a_id), app.src('product', p.b_id)),
             jsonb_build_object('a', p.a_code, 'b', p.b_code, 'a_name', p.a_name, 'b_name', p.b_name,
                                'similarity', round(p.sim::numeric, 3)))),
           app.finding_proposal('duplicate_information', null, 2)
      from pairs p where p.sim >= 0.85
     limit 30;
    return;
  end if;

  -- ------------------------------------------------------ missing information
  if p_analysis = 'missing_info' then
    return query
    with rules as (
      select 'doc_no_dates' as rule, 'document' as t, d.id, d.code
        from public.documents d
       where d.organization_id = p_org and d.archived_at is null and d.document_date is null and d.valid_until is null
      union all
      select 'contract_no_expiry', 'document', d.id, d.code
        from public.documents d
       where d.organization_id = p_org and d.archived_at is null and d.category = 'contract' and d.valid_until is null
      union all
      select 'resource_no_owner', 'resource', r.id, r.code
        from public.resources r
       where r.organization_id = p_org and r.archived_at is null and r.status <> 'retired'
         and r.owner_employee_id is null and r.importance_level >= 4
      union all
      select 'supplier_no_tax', 'supplier', s.id, s.code
        from public.suppliers s
       where s.organization_id = p_org and s.archived_at is null and nullif(trim(s.tax_code), '') is null
      union all
      select 'customer_no_terms', 'customer', c.id, c.code
        from public.customers c
       where c.organization_id = p_org and c.archived_at is null and c.credit_terms_days is null
      union all
      select 'product_no_reorder', 'product', p.id, p.code
        from public.products p
       where p.organization_id = p_org and p.archived_at is null and (p.reorder_point is null or p.standard_cost is null)
      union all
      select 'kpi_no_target', 'kpi', k.id, k.code
        from public.kpis k where k.organization_id = p_org and k.archived_at is null and k.target is null
      union all
      select 'kpi_stale', 'kpi', k.id, k.code
        from public.kpis k
       where k.organization_id = p_org and k.archived_at is null
         and not exists (select 1 from public.kpi_values v where v.kpi_id = k.id and v.period_end >= current_date - 60)
      union all
      select 'process_no_accountable', 'process', pr.id, pr.code
        from public.processes pr
       where pr.organization_id = p_org and pr.archived_at is null
         and not exists (select 1 from public.responsibilities x
                          where x.process_id = pr.id and x.process_step_id is null and x.raci_role = 'A')
      union all
      select 'finding_no_evidence', 'finding', f.id, f.code
        from public.findings f
       where f.organization_id = p_org and f.archived_at is null and f.status <> 'closed'
         and (p_project is null or f.project_id = p_project)
         and not exists (select 1 from public.finding_evidence fe where fe.finding_id = f.id)
      union all
      select 'evidence_unverified_old', 'evidence', e.id, e.code
        from public.evidence e
       where e.organization_id = p_org and e.archived_at is null and e.verification_status = 'unverified'
         and e.collected_at < current_date - 30 and (p_project is null or e.project_id = p_project)
      union all
      select 'outcome_unmeasured', 'decision', d.id, d.code
        from public.decisions d
       where d.organization_id = p_org and d.archived_at is null and d.status in ('implementing','completed')
         and (p_project is null or d.project_id = p_project)
         and not exists (select 1 from public.outcomes o where o.decision_id = d.id
                          and (o.actual_value is not null or nullif(trim(o.actual_outcome), '') is not null))
    ), meta(rule, noun, what, sev) as (values
      ('doc_no_dates', 'tài liệu', 'ngày lập và ngày hết hiệu lực', 2),
      ('contract_no_expiry', 'hợp đồng', 'ngày hết hiệu lực', 3),
      ('resource_no_owner', 'nguồn lực quan trọng (mức 4–5)', 'người phụ trách', 3),
      ('supplier_no_tax', 'nhà cung cấp', 'mã số thuế', 2),
      ('customer_no_terms', 'khách hàng', 'thời hạn công nợ', 2),
      ('product_no_reorder', 'mặt hàng', 'điểm đặt hàng lại hoặc giá vốn chuẩn', 2),
      ('kpi_no_target', 'chỉ số KPI', 'mục tiêu', 2),
      ('kpi_stale', 'chỉ số KPI', 'số đo trong 60 ngày gần nhất', 2),
      ('process_no_accountable', 'quy trình', 'người chịu trách nhiệm giải trình (A)', 3),
      ('finding_no_evidence', 'phát hiện', 'bằng chứng', 3),
      ('evidence_unverified_old', 'bằng chứng thu thập trên 30 ngày', 'xác minh', 2),
      ('outcome_unmeasured', 'quyết định đang/đã triển khai', 'kết quả thực tế đo được', 3)
    ), g as (
      select r.rule, min(r.t) as t, count(*) as n,
             jsonb_agg(app.src(r.t, r.id) order by r.code) filter (where true) as all_src,
             (array_agg(r.code order by r.code))[1:10] as codes,
             md5(string_agg(r.id::text, ',' order by r.id)) as h
        from rules r group by r.rule
    )
    select 'missing:' || g.rule || ':' || g.h,
           'Thiếu thông tin: ' || g.n || ' ' || m.noun || ' chưa có ' || m.what,
           null::text, m.sev::smallint, 0.99,
           jsonb_build_array(app.claim(
             format('%s %s chưa có %s: %s%s.', g.n, m.noun, m.what, array_to_string(g.codes, ', '),
                    case when g.n > 10 then format(' và %s bản ghi khác', g.n - 10) else '' end),
             (select jsonb_agg(x) from (select x from jsonb_array_elements(g.all_src) x limit 25) y),
             jsonb_build_object('count', g.n, 'codes', array_to_string(g.codes, ', '), 'more', greatest(g.n - 10, 0)))),
           app.finding_proposal('gap', null, m.sev)
      from g join meta m on m.rule = g.rule;
    return;
  end if;

  -- ------------------------------------------------------------- dependency
  if p_analysis = 'dependency' then
    return query
    with c as (
      select * from public.concentration(p_org, 180) x
       where (x.kind = 'supplier' and x.share >= 0.6 and x.scope_share_of_total >= 0.1)
          or (x.kind = 'customer' and x.share >= 0.25)
    ), tx as (
      select c.party_id, count(t.id) as n,
             jsonb_agg(app.src('transaction', t.id) order by t.total_amount desc) as srcs
        from c join public.transactions t
          on t.organization_id = p_org and t.status = 'confirmed' and t.basis = 'actual'
         and t.document_date > current_date - 180
         and ((c.kind = 'supplier' and t.supplier_id = c.party_id) or (c.kind = 'customer' and t.customer_id = c.party_id))
       group by c.party_id
    )
    select 'dependency:' || c.kind || ':' || c.party_id || ':' || c.scope,
           case c.kind when 'supplier' then 'Phụ thuộc nhà cung cấp ' || c.code || ' (' || c.scope || ')'
                       else 'Phụ thuộc khách hàng ' || c.code end,
           null::text, (case when c.share >= 0.8 then 4 else 3 end)::smallint, 0.9,
           jsonb_build_array(
             app.claim(
               case c.kind
                 when 'supplier' then format('%s "%s" chiếm %s giá trị mua nhóm "%s" trong 180 ngày (%s trên tổng %s).',
                   c.code, c.name, app.vn_pct(c.share), c.scope, app.vn_money(c.amount), app.vn_money(c.scope_total))
                 else format('%s "%s" chiếm %s doanh thu trong 180 ngày (%s trên tổng %s).',
                   c.code, c.name, app.vn_pct(c.share), app.vn_money(c.amount), app.vn_money(c.scope_total)) end,
               jsonb_build_array(app.src(c.kind, c.party_id))
                 || case when c.resource_id is not null then jsonb_build_array(app.src('resource', c.resource_id)) else '[]'::jsonb end,
               jsonb_build_object('code', c.code, 'name', c.name, 'scope', c.scope, 'share', c.share, 'amount', c.amount,
                                  'scope_total', c.scope_total, 'days', 180)),
             app.claim(
               format('Số liệu tính từ %s chứng từ đã xác nhận, cơ sở thực tế.', coalesce(tx.n, 0)),
               (select jsonb_agg(x) from (select x from jsonb_array_elements(tx.srcs) x limit 10) y),
               jsonb_build_object('n', coalesce(tx.n, 0)))),
           app.finding_proposal('concentration', 13, case when c.share >= 0.8 then 4 else 3 end)
      from c join tx on tx.party_id = c.party_id;

    return query
    select 'dependency:single_point:' || d.id,
           'Điểm phụ thuộc đơn: ' || a.code || ' → ' || b.code,
           null::text, 4::smallint, 0.9,
           jsonb_build_array(app.claim(
             format('%s "%s" phụ thuộc vào %s "%s" (mức %s/5) và được đánh dấu là điểm lỗi đơn.',
                    a.code, a.name, b.code, b.name, d.strength),
             jsonb_build_array(app.src('resource_dependency', d.id), app.src('resource', a.id), app.src('resource', b.id)),
             jsonb_build_object('a', a.code, 'b', b.code, 'a_name', a.name, 'b_name', b.name, 'strength', d.strength, 'max', 5))),
           app.finding_proposal('dependency', 13, 4)
      from public.resource_dependencies d
      join public.resources a on a.id = d.from_resource_id
      join public.resources b on b.id = d.to_resource_id
     where d.organization_id = p_org and d.is_single_point and a.archived_at is null and b.archived_at is null;

    return query
    with hub as (
      select r.id, r.code, r.name, r.replacement_difficulty, count(*) as n,
             jsonb_agg(app.src('resource_dependency', d.id)) as srcs
        from public.resources r
        join public.resource_dependencies d on d.to_resource_id = r.id
       where r.organization_id = p_org and r.archived_at is null and r.replacement_difficulty >= 4
       group by r.id, r.code, r.name, r.replacement_difficulty
      having count(*) >= 3
    )
    select 'dependency:hub:' || h.id || ':' || h.n,
           'Nhiều nguồn lực cùng dựa vào ' || h.code,
           null::text, 3::smallint, 0.85,
           jsonb_build_array(app.claim(
             format('%s nguồn lực phụ thuộc vào %s "%s", vốn khó thay thế (mức %s/5).', h.n, h.code, h.name, h.replacement_difficulty),
             jsonb_build_array(app.src('resource', h.id)) || h.srcs,
             jsonb_build_object('n', h.n, 'code', h.code, 'name', h.name, 'difficulty', h.replacement_difficulty, 'max', 5))),
           app.finding_proposal('dependency', 13, 3)
      from hub h;
    return;
  end if;

  -- -------------------------------------------------------------- imbalance
  if p_analysis = 'imbalance' then
    return query
    with pos as (
      select v.product_id, v.warehouse_id, v.on_hand from public.v_inventory_position v where v.organization_id = p_org
    ), pr as (
      select p.id, p.code, p.name, p.unit, p.reorder_point,
             lo.warehouse_id as lo_wh, lo.on_hand as lo_qty, hi.warehouse_id as hi_wh, hi.on_hand as hi_qty
        from public.products p
        cross join lateral (select x.warehouse_id, x.on_hand from pos x where x.product_id = p.id order by x.on_hand asc limit 1) lo
        cross join lateral (select x.warehouse_id, x.on_hand from pos x where x.product_id = p.id order by x.on_hand desc limit 1) hi
       where p.organization_id = p_org and p.archived_at is null and p.reorder_point > 0 and lo.warehouse_id <> hi.warehouse_id
    )
    select 'imbalance:stock:' || pr.id || ':' || pr.lo_wh || ':' || pr.hi_wh,
           'Lệch tồn kho giữa các kho: ' || pr.code,
           null::text, 3::smallint, 0.85,
           jsonb_build_array(app.claim(
             format('%s "%s": kho "%s" còn %s %s (điểm đặt hàng lại %s) trong khi kho "%s" còn %s %s.',
                    pr.code, pr.name, wl.name, app.vn_num(pr.lo_qty, 2), pr.unit, app.vn_num(pr.reorder_point, 2),
                    wh.name, app.vn_num(pr.hi_qty, 2), pr.unit),
             jsonb_build_array(app.src('product', pr.id), app.src('warehouse', wl.id), app.src('warehouse', wh.id)),
             jsonb_build_object('code', pr.code, 'name', pr.name, 'low_wh', wl.name, 'high_wh', wh.name, 'unit', pr.unit,
                                'low', pr.lo_qty, 'high', pr.hi_qty, 'reorder_point', pr.reorder_point))),
           app.finding_proposal('observation', 17, 3)
      from pr
      join public.warehouses wl on wl.id = pr.lo_wh
      join public.warehouses wh on wh.id = pr.hi_wh
     where pr.lo_qty <= pr.reorder_point and pr.hi_qty >= 2 * pr.reorder_point;

    return query
    with a as (
      select x.employee_id, count(distinct x.process_id) as n,
             jsonb_agg(distinct app.src('process', x.process_id)) as srcs
        from public.responsibilities x
       where x.organization_id = p_org and x.raci_role = 'A' and x.employee_id is not null
       group by x.employee_id
    ), avg_a as (select avg(n) as m, count(*) as people from a)
    select 'imbalance:accountability:' || e.id || ':' || a.n,
           'Dồn trách nhiệm giải trình vào ' || e.full_name,
           null::text, 3::smallint, 0.8,
           jsonb_build_array(app.claim(
             format('%s là người chịu trách nhiệm giải trình (A) cho %s quy trình, trong khi bình quân %s người có vai trò A là %s quy trình/người.',
                    e.full_name, a.n, avg_a.people, app.vn_num(avg_a.m, 1)),
             jsonb_build_array(app.src('employee', e.id)) || a.srcs,
             jsonb_build_object('name', e.full_name, 'n', a.n, 'people', avg_a.people, 'avg', round(avg_a.m, 1)))),
           app.finding_proposal('department_imbalance', 14, 3)
      from a cross join avg_a join public.employees e on e.id = a.employee_id
     where a.n >= 3 and a.n >= 2 * avg_a.m and avg_a.people >= 2;
    return;
  end if;

  -- ------------------------------------------------------------- historical
  if p_analysis = 'historical' then
    v_m1 := (date_trunc('month', current_date) - interval '1 month')::date;
    v_m0 := (v_m1 - interval '1 month')::date;
    return query
    with f as (select * from public.monthly_flows(p_org, 4)),
    a as (select * from f where f.month = v_m0), b as (select * from f where f.month = v_m1),
    m(metric, label, txn_type, v0, v1) as (
      select 'revenue', 'Doanh thu', 'sale', a.revenue, b.revenue from a, b
      union all select 'purchases', 'Giá trị mua hàng', 'purchase', a.purchases, b.purchases from a, b
    ), chg as (
      select m.*, (m.v1 - m.v0) / m.v0 as change from m where m.v0 > 0 and m.v1 is not null
    ), tx as (
      select chg.metric, count(t.id) as n,
             jsonb_agg(app.src('transaction', t.id) order by t.total_amount desc) as srcs
        from chg join public.transactions t
          on t.organization_id = p_org and t.txn_type = chg.txn_type and t.status = 'confirmed' and t.basis = 'actual'
         and t.document_date >= v_m0 and t.document_date < (v_m1 + interval '1 month')::date
       group by chg.metric
    )
    select 'historical:' || chg.metric || ':' || to_char(v_m1, 'YYYY-MM'),
           chg.label || (case when chg.change > 0 then ' tăng ' else ' giảm ' end) || app.vn_pct(abs(chg.change))
             || ' so với tháng trước',
           null::text, (case when abs(chg.change) >= 0.4 then 3 else 2 end)::smallint, 0.95,
           jsonb_build_array(
             app.claim(format('%s tháng %s là %s, tháng %s là %s (%s%s).', chg.label, to_char(v_m1, 'MM/YYYY'),
                              app.vn_money(chg.v1), to_char(v_m0, 'MM/YYYY'), app.vn_money(chg.v0),
                              case when chg.change > 0 then '+' else '−' end, app.vn_pct(abs(chg.change))),
                       (select jsonb_agg(x) from (select x from jsonb_array_elements(tx.srcs) x limit 15) y),
                       jsonb_build_object('m1', to_char(v_m1, 'MM/YYYY'), 'm0', to_char(v_m0, 'MM/YYYY'),
                                          'v1', chg.v1, 'v0', chg.v0, 'change', round(abs(chg.change), 4))),
             app.claim(format('Chỉ tính %s chứng từ đã xác nhận, cơ sở thực tế; ước tính và dự báo không được tính.', tx.n),
                       (select jsonb_agg(x) from (select x from jsonb_array_elements(tx.srcs) x limit 15) y),
                       jsonb_build_object('n', tx.n))),
           app.finding_proposal('observation', 15, case when abs(chg.change) >= 0.4 then 3 else 2 end)
      from chg join tx on tx.metric = chg.metric
     where abs(chg.change) >= 0.2;

    return query
    with v as (
      select k.id as kpi_id, k.code, k.name, k.unit, x.id, x.value, x.period_end,
             row_number() over (partition by k.id order by x.period_end desc) as rn
        from public.kpis k join public.kpi_values x on x.kpi_id = k.id and x.basis = 'actual'
       where k.organization_id = p_org and k.archived_at is null
    ), p as (
      select l.kpi_id, l.code, l.name, l.unit, l.id as l_id, l.value as l_v, l.period_end as l_d,
             q.id as q_id, q.value as q_v, q.period_end as q_d
        from v l join v q on q.kpi_id = l.kpi_id and l.rn = 1 and q.rn = 2
       where q.value <> 0 and abs((l.value - q.value) / q.value) >= 0.2
    )
    select 'historical:kpi:' || p.l_id,
           'Chỉ số ' || p.code || ' thay đổi mạnh so với kỳ trước',
           null::text, 2::smallint, 0.95,
           jsonb_build_array(app.claim(
             format('%s "%s" kỳ đến %s đạt %s %s, kỳ đến %s đạt %s %s (thay đổi %s).', p.code, p.name, app.vn_date(p.l_d),
                    app.vn_num(p.l_v, 2), coalesce(p.unit, ''), app.vn_date(p.q_d), app.vn_num(p.q_v, 2), coalesce(p.unit, ''),
                    app.vn_pct(abs((p.l_v - p.q_v) / p.q_v))),
             jsonb_build_array(app.src('kpi', p.kpi_id), app.src('kpi_value', p.l_id), app.src('kpi_value', p.q_id)),
             jsonb_build_object('code', p.code, 'name', p.name, 'unit', p.unit, 'l_d', app.vn_date(p.l_d), 'q_d', app.vn_date(p.q_d),
                                'l_v', p.l_v, 'q_v', p.q_v, 'change', round(abs((p.l_v - p.q_v) / p.q_v), 4)))),
           app.finding_proposal('observation', 14, 2)
      from p;
    return;
  end if;

  -- ---------------------------------------------------------------- outcome
  if p_analysis = 'outcome' then
    return query
    select 'outcome:variance:' || o.id || ':' || o.actual_value,
           'Kết quả ' || o.code || ' lệch so với kỳ vọng',
           null::text, (case when o.actual_value / o.expected_value < 0.5 then 4 else 3 end)::smallint, 0.95,
           jsonb_build_array(app.claim(
             format('%s của quyết định %s: kỳ vọng %s %s, thực tế %s %s, đạt %s mức kỳ vọng.', o.code, d.code,
                    app.vn_num(o.expected_value, 2), coalesce(o.unit, ''), app.vn_num(o.actual_value, 2), coalesce(o.unit, ''),
                    app.vn_pct(o.actual_value / o.expected_value)),
             jsonb_build_array(app.src('outcome', o.id), app.src('decision', d.id))
               || coalesce((select jsonb_agg(app.src('recommendation', dr.recommendation_id))
                              from public.decision_recommendations dr where dr.decision_id = d.id), '[]'::jsonb),
             jsonb_build_object('code', o.code, 'decision', d.code, 'expected', o.expected_value, 'actual', o.actual_value,
                                'unit', o.unit, 'ratio', round(o.actual_value / o.expected_value, 4)))),
           app.finding_proposal('observation', null, case when o.actual_value / o.expected_value < 0.5 then 4 else 3 end)
      from public.outcomes o join public.decisions d on d.id = o.decision_id
     where o.organization_id = p_org and o.expected_value is not null and o.expected_value <> 0
       and o.actual_value is not null and (p_project is null or d.project_id = p_project)
       and (o.actual_value / o.expected_value < 0.8 or o.actual_value / o.expected_value > 1.25);

    return query
    select 'outcome:unmeasured:' || d.id,
           'Quyết định ' || d.code || ' chưa được đo kết quả',
           null::text, 3::smallint, 0.95,
           jsonb_build_array(app.claim(
             format('%s "%s" ở trạng thái "%s" từ %s nhưng chưa có kết quả thực tế nào được ghi nhận.', d.code, d.title,
                    case d.status when 'completed' then 'đã hoàn thành' else 'đang triển khai' end, app.vn_date(d.decision_date)),
             jsonb_build_array(app.src('decision', d.id)),
             jsonb_build_object('code', d.code, 'title', d.title, 'date', app.vn_date(d.decision_date)))),
           app.finding_proposal('gap', null, 3)
      from public.decisions d
     where d.organization_id = p_org and d.archived_at is null and d.status in ('implementing','completed')
       and d.decision_date < current_date - 30 and (p_project is null or d.project_id = p_project)
       and not exists (select 1 from public.outcomes o where o.decision_id = d.id
                        and (o.actual_value is not null or nullif(trim(o.actual_outcome), '') is not null));
    return;
  end if;

  -- --------------------------------------------------------- recommendation
  if p_analysis = 'recommendation' then
    return query
    with f as (
      select f.*,
             (select jsonb_agg(app.src('evidence', e.id) order by e.code)
                from public.finding_evidence fe join public.evidence e on e.id = fe.evidence_id
               where fe.finding_id = f.id and e.verification_status = 'verified' and e.archived_at is null) as ev,
             (select string_agg(e.code, ', ' order by e.code)
                from public.finding_evidence fe join public.evidence e on e.id = fe.evidence_id
               where fe.finding_id = f.id and e.verification_status = 'verified' and e.archived_at is null) as ev_codes
        from public.findings f
       where f.organization_id = p_org and f.archived_at is null and f.status in ('analyzed','approved','in_progress','verified')
         and (p_project is null or f.project_id = p_project)
         and not exists (select 1 from public.recommendation_findings rf join public.recommendations r on r.id = rf.recommendation_id
                          where rf.finding_id = f.id and r.archived_at is null and r.status not in ('rejected','cancelled'))
    ), t(kind, verb, rkind) as (values
      ('concentration', 'Đa dạng hóa nguồn cung/khách hàng để giảm tập trung', 'general'),
      ('dependency', 'Giảm phụ thuộc và lập phương án dự phòng', 'general'),
      ('duplicate_information', 'Hợp nhất thông tin trùng lặp và chỉ định nguồn chuẩn', 'process'),
      ('outdated_document', 'Rà soát, cập nhật tài liệu và đặt lịch xem xét định kỳ', 'process'),
      ('bottleneck', 'Khơi thông điểm nghẽn', 'process'),
      ('process_delay', 'Rút ngắn thời gian xử lý của quy trình', 'process'),
      ('department_imbalance', 'Phân bổ lại trách nhiệm và nguồn lực giữa các bộ phận', 'process'),
      ('unused_resource', 'Khai thác hoặc thanh lý nguồn lực chưa sử dụng', 'general'),
      ('gap', 'Bổ sung thông tin và trách nhiệm còn thiếu', 'process'),
      ('risk', 'Lập biện pháp kiểm soát rủi ro', 'general'),
      ('observation', 'Xử lý vấn đề đã quan sát', 'general')
    )
    select 'recommendation:' || f.id,
           left(t.verb || ': ' || f.title, 300),
           format('%s. Phát hiện %s ("%s", mức %s/5) đã có bằng chứng xác minh %s.', t.verb, f.code, f.title, f.severity, f.ev_codes),
           f.severity, 0.7,
           jsonb_build_array(
             app.claim(format('%s "%s" có mức nghiêm trọng %s/5 và chưa có khuyến nghị nào.', f.code, f.title, f.severity),
                       jsonb_build_array(app.src('finding', f.id)),
                       jsonb_build_object('code', f.code, 'title', f.title, 'severity', f.severity, 'max', 5)),
             app.claim(format('Bằng chứng đã xác minh: %s.', f.ev_codes), f.ev,
                       jsonb_build_object('codes', f.ev_codes))),
           jsonb_build_object('action', 'recommendation', 'finding_ids', jsonb_build_array(f.id),
                              'title', left(t.verb || ': ' || f.title, 300),
                              'description', format('%s cho phát hiện %s "%s". Nội dung do AI gợi ý, cần tư vấn viên rà soát trước khi áp dụng.',
                                                    t.verb, f.code, f.title),
                              'rationale', format('Dựa trên %s (mức %s/5) và bằng chứng đã xác minh %s.', f.code, f.severity, f.ev_codes),
                              'priority', least(5, greatest(1, f.severity)), 'kind', t.rkind)
      from f join t on t.kind = f.kind
     where f.ev is not null
     order by f.severity desc
     limit 20;
    return;
  end if;

  -- --------------------------------------------------------- report summary
  if p_analysis = 'report_summary' then
    if p_project is null then return; end if;
    return query
    with r as (
      select x.* from public.reports x where x.project_id = p_project and x.organization_id = p_org and x.status = 'draft'
       order by x.version desc limit 1
    ), pj as (select p.* from public.projects p where p.id = p_project),
    f as (select f.* from public.findings f where f.organization_id = p_org and f.project_id = p_project and f.archived_at is null),
    fs as (
      select count(*) as n, count(*) filter (where f.severity >= 4) as high,
             count(*) filter (where exists (select 1 from public.finding_evidence fe join public.evidence e on e.id = fe.evidence_id
                                            where fe.finding_id = f.id and e.verification_status = 'verified')) as backed,
             jsonb_agg(app.src('finding', f.id)) as srcs
        from f
    ), top as (
      select f.id, f.code, f.title, f.severity, f.assertion_type,
             (select count(*) from public.finding_evidence fe where fe.finding_id = f.id) as ev_n,
             (select count(*) from public.finding_evidence fe join public.evidence e on e.id = fe.evidence_id
               where fe.finding_id = f.id and e.verification_status = 'verified') as ev_v,
             (select jsonb_agg(app.src('evidence', fe.evidence_id)) from public.finding_evidence fe where fe.finding_id = f.id) as ev_src
        from f order by f.severity desc, f.code limit 3
    ), rc as (
      select count(*) as n, jsonb_agg(app.src('recommendation', x.id)) as srcs
        from public.recommendations x
       where x.organization_id = p_org and x.project_id = p_project and x.archived_at is null
    )
    select 'report_summary:' || r.id || ':' || md5(fs.n || ':' || fs.high || ':' || fs.backed || ':' || rc.n
                                                  || ':' || coalesce((select string_agg(top.code, ',') from top), '')),
           'Tóm tắt chẩn đoán do AI hỗ trợ cho ' || r.code,
           null::text, 3::smallint, 0.8,
           jsonb_build_array(
             app.claim(format('Dự án %s ghi nhận %s phát hiện, trong đó %s phát hiện mức nghiêm trọng từ 4/5 trở lên.',
                              pj.code, fs.n, fs.high),
                       jsonb_build_array(app.src('project', pj.id)) || coalesce(fs.srcs, '[]'::jsonb),
                       jsonb_build_object('project', pj.code, 'report', r.code, 'n', fs.n, 'high', fs.high, 'threshold', 4, 'max', 5)),
             app.claim(format('%s trên %s phát hiện có ít nhất một bằng chứng đã xác minh.', fs.backed, fs.n),
                       jsonb_build_array(app.src('project', pj.id)) || coalesce(fs.srcs, '[]'::jsonb),
                       jsonb_build_object('backed', fs.backed, 'n', fs.n)))
           || coalesce((select jsonb_agg(app.claim(
                format('%s "%s" (mức %s/5, %s) dựa trên %s bằng chứng, %s đã xác minh.', top.code, top.title, top.severity,
                       case top.assertion_type when 'fact' then 'sự thật đã xác minh' when 'hypothesis' then 'giả thuyết' else 'diễn giải' end,
                       top.ev_n, top.ev_v),
                jsonb_build_array(app.src('finding', top.id)) || coalesce(top.ev_src, '[]'::jsonb),
                jsonb_build_object('code', top.code, 'title', top.title, 'severity', top.severity, 'max', 5,
                                   'ev_n', top.ev_n, 'ev_v', top.ev_v)) order by top.severity desc, top.code) from top), '[]'::jsonb)
           || case when rc.n > 0 then jsonb_build_array(app.claim(
                format('Đã có %s khuyến nghị gắn với dự án.', rc.n), rc.srcs, jsonb_build_object('n', rc.n)))
              else '[]'::jsonb end,
           jsonb_build_object('action', 'report_summary', 'report_id', r.id)
      from r, pj, fs, rc
     where fs.n > 0;
    return;
  end if;

  raise exception 'Loại phân tích không hợp lệ: %', p_analysis using errcode = '22023';
end $$;

-- ---------------------------------------------------------------------
-- Recording a suggestion (atomic: suggestion + its sources)
-- ---------------------------------------------------------------------
create or replace function public.record_ai_suggestion(p_run uuid, p jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_run public.ai_runs;
  v_id uuid;
  v_claim jsonb;
begin
  select * into v_run from public.ai_runs where id = p_run;
  if not found or v_run.status <> 'running' or v_run.started_by is distinct from auth.uid() then
    raise exception 'Lượt phân tích không hợp lệ.' using errcode = '42501';
  end if;
  if jsonb_typeof(p->'claims') <> 'array' or jsonb_array_length(p->'claims') = 0 then
    raise exception 'Gợi ý AI phải có ít nhất một nhận định.' using errcode = 'P0001', hint = 'ai.requires_claim';
  end if;
  for v_claim in select * from jsonb_array_elements(p->'claims') loop
    if length(trim(coalesce(v_claim->>'text', ''))) = 0
       or jsonb_typeof(v_claim->'sources') <> 'array' or jsonb_array_length(v_claim->'sources') = 0 then
      raise exception 'Mỗi nhận định phải trích dẫn ít nhất một bản ghi nguồn.' using errcode = 'P0001', hint = 'ai.claim_requires_source';
    end if;
  end loop;

  if exists (select 1 from public.ai_suggestions s where s.organization_id = v_run.organization_id
             and s.fingerprint = p->>'fingerprint') then
    return null;  -- already suggested (pending, accepted or rejected): never repeat
  end if;

  insert into public.ai_suggestions (organization_id, run_id, project_id, analysis, fingerprint, title, body, claims,
                                     proposal, confidence, severity, provider, model)
  values (v_run.organization_id, v_run.id, v_run.project_id, p->>'analysis', p->>'fingerprint', left(p->>'title', 300),
          nullif(p->>'body', ''), p->'claims', coalesce(p->'proposal', '{}'::jsonb),
          nullif(p->>'confidence', '')::numeric, nullif(p->>'severity', '')::smallint,
          coalesce(p->>'provider', v_run.provider), coalesce(p->>'model', v_run.model))
  returning id into v_id;

  insert into public.ai_suggestion_sources (organization_id, suggestion_id, source_type, source_id)
  select distinct v_run.organization_id, v_id, s->>'type', (s->>'id')::uuid
    from jsonb_array_elements(p->'claims') c, jsonb_array_elements(c->'sources') s;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Human review. Accepting turns a suggestion into a normal record that then
-- follows the evidence chain (hypothesis findings, unverified AI evidence,
-- proposed recommendations).
-- ---------------------------------------------------------------------
create or replace function public.review_ai_suggestion(p_id uuid, p_accept boolean, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  s public.ai_suggestions;
  v_org uuid;
  v_visibility text;
  v_codes text;
  v_ev uuid; v_f uuid; v_rec uuid;
  v_name text;
  v_result_type text; v_result uuid;
begin
  if auth.uid() is null then
    raise exception 'Cần người duyệt đã đăng nhập.' using errcode = '42501';
  end if;
  select * into s from public.ai_suggestions where id = p_id for update;
  if not found or not app.can_see_ai(s.organization_id, s.project_id) then
    raise exception 'Không tìm thấy gợi ý.' using errcode = 'P0002';
  end if;
  v_org := s.organization_id;
  if not app.can_govern(v_org) then
    raise exception 'Chỉ chủ sở hữu, quản trị viên hoặc tư vấn viên được duyệt gợi ý AI.' using errcode = '42501';
  end if;
  if (s.project_id is not null or s.analysis = 'report_summary') and not app.is_consultant(v_org) then
    raise exception 'Gợi ý thuộc dự án tư vấn phải do tư vấn viên LH duyệt.' using errcode = '42501';
  end if;
  if s.status <> 'pending' then
    raise exception 'Gợi ý này đã được xem xét.' using errcode = 'P0001';
  end if;

  if not p_accept then
    if length(trim(coalesce(p_note, ''))) < 3 then
      raise exception 'Hãy ghi lý do từ chối.' using errcode = 'P0001';
    end if;
    update public.ai_suggestions set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = trim(p_note)
     where id = p_id;
    return null;
  end if;

  v_visibility := case when s.project_id is not null then 'internal' else 'client' end;
  select string_agg(distinct coalesce(
           (select d.code from public.documents d where d.id = x.source_id), (select e.code from public.evidence e where e.id = x.source_id),
           (select f.code from public.findings f where f.id = x.source_id), (select r.code from public.resources r where r.id = x.source_id),
           (select t.code from public.transactions t where t.id = x.source_id), (select su.code from public.suppliers su where su.id = x.source_id),
           (select c.code from public.customers c where c.id = x.source_id), (select pr.code from public.products pr where pr.id = x.source_id),
           (select k.code from public.kpis k where k.id = x.source_id), (select o.code from public.outcomes o where o.id = x.source_id),
           (select de.code from public.decisions de where de.id = x.source_id), (select rc.code from public.recommendations rc where rc.id = x.source_id),
           (select ps.code from public.processes ps where ps.id = x.source_id)), ', ')
    into v_codes
    from public.ai_suggestion_sources x where x.suggestion_id = p_id;

  if s.proposal->>'action' = 'finding' then
    insert into public.evidence (organization_id, title, description, source_type, source_description, data_ref,
                                 collected_at, basis, data_origin, created_by, project_id, visibility)
    values (v_org, left('Phân tích AI ' || s.code || ': ' || s.title, 300),
            (select string_agg(c->>'text', E'\n' order by ord) from jsonb_array_elements(s.claims) with ordinality t(c, ord)),
            'data_record',
            'Phân tích AI ' || s.code || ' (' || s.provider || coalesce(' / ' || s.model, '') || ') từ các bản ghi: '
              || coalesce(v_codes, '—') || '. Được ' || coalesce((select p.full_name from public.profiles p where p.id = auth.uid()), 'người duyệt')
              || ' chấp nhận ngày ' || to_char(current_date, 'DD/MM/YYYY') || '; cần xác minh trước khi coi là sự thật.',
            jsonb_build_object('ai_suggestion_id', s.id, 'ai_code', s.code, 'claims', s.claims),
            current_date, 'actual', 'ai', auth.uid(), s.project_id, v_visibility)
    returning id into v_ev;

    insert into public.findings (organization_id, title, description, kind, principle, assertion_type, severity,
                                 data_origin, created_by, project_id, visibility)
    values (v_org, left(s.title, 300),
            coalesce(s.body, (select string_agg(c->>'text', E'\n' order by ord) from jsonb_array_elements(s.claims) with ordinality t(c, ord)))
              || E'\n\n(Giả thuyết từ phân tích AI ' || s.code || ', đã được người duyệt chấp nhận để điều tra.)',
            coalesce(s.proposal->>'finding_kind', 'observation'), nullif(s.proposal->>'principle', '')::smallint,
            'hypothesis', coalesce(nullif(s.proposal->>'severity', '')::smallint, s.severity, 3),
            'ai', auth.uid(), s.project_id, v_visibility)
    returning id into v_f;

    insert into public.finding_evidence (organization_id, finding_id, evidence_id, relevance_note)
    values (v_org, v_f, v_ev, 'Kết quả phân tích AI ' || s.code || '.');
    insert into public.finding_resources (organization_id, finding_id, resource_id)
      select v_org, v_f, x.source_id from public.ai_suggestion_sources x
       where x.suggestion_id = p_id and x.source_type = 'resource' on conflict do nothing;
    insert into public.evidence_resources (organization_id, evidence_id, resource_id)
      select v_org, v_ev, x.source_id from public.ai_suggestion_sources x
       where x.suggestion_id = p_id and x.source_type = 'resource' on conflict do nothing;
    v_result_type := 'finding'; v_result := v_f;

  elsif s.proposal->>'action' = 'recommendation' then
    v_rec := public.save_recommendation(v_org, null, jsonb_build_object(
               'title', s.proposal->>'title', 'description', s.proposal->>'description',
               'rationale', (s.proposal->>'rationale') || ' (Gợi ý AI ' || s.code || ', đã được duyệt.)',
               'priority', s.proposal->>'priority', 'kind', s.proposal->>'kind', 'status', 'proposed'),
             array(select (x #>> '{}')::uuid from jsonb_array_elements(s.proposal->'finding_ids') x));
    update public.recommendations set data_origin = 'ai', project_id = s.project_id, visibility = v_visibility where id = v_rec;
    v_result_type := 'recommendation'; v_result := v_rec;

  elsif s.proposal->>'action' = 'classify' then
    update public.documents set category = s.proposal->>'category', category_source = 'ai_reviewed'
     where id = (s.proposal->>'document_id')::uuid and organization_id = v_org;
    v_result_type := 'document'; v_result := (s.proposal->>'document_id')::uuid;

  elsif s.proposal->>'action' = 'extract' then
    update public.documents set
      document_date = coalesce(document_date, nullif(s.proposal->>'document_date', '')::date),
      valid_until   = coalesce(valid_until, nullif(s.proposal->>'valid_until', '')::date)
     where id = (s.proposal->>'document_id')::uuid and organization_id = v_org;
    v_result_type := 'document'; v_result := (s.proposal->>'document_id')::uuid;

  elsif s.proposal->>'action' = 'report_summary' then
    select coalesce(p.full_name, 'Tư vấn viên') into v_name from public.profiles p where p.id = auth.uid();
    update public.reports
       set content = content || jsonb_build_object('ai_summary', jsonb_build_object(
             'code', s.code, 'claims', s.claims, 'provider', s.provider, 'model', s.model,
             'approved_by', coalesce(v_name, 'Tư vấn viên'), 'approved_at', now()))
     where id = (s.proposal->>'report_id')::uuid and organization_id = v_org and status = 'draft';
    if not found then
      raise exception 'Báo cáo nháp không còn; hãy tạo bản nháp mới rồi chạy lại phân tích.' using errcode = 'P0001';
    end if;
    v_result_type := 'report'; v_result := (s.proposal->>'report_id')::uuid;
  else
    raise exception 'Gợi ý không có hành động hợp lệ.' using errcode = 'P0001';
  end if;

  update public.ai_suggestions set status = 'accepted', reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = nullif(trim(coalesce(p_note, '')), ''), result_type = v_result_type, result_id = v_result
   where id = p_id;
  return v_result;
end $$;

grant execute on function public.ai_candidates, public.record_ai_suggestion, public.review_ai_suggestion to authenticated;
revoke execute on function public.ai_candidates, public.record_ai_suggestion, public.review_ai_suggestion from anon, public;
grant execute on function app.vn_num, app.vn_money, app.vn_pct, app.vn_date, app.src, app.claim, app.finding_proposal to authenticated;
