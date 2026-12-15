-- =====================================================================
-- Migration 5: dashboard & chain read models (computed in SQL, RLS applies)
-- DATABASE_DESIGN §6 (read-side helpers), §8 (dashboard sources)
-- =====================================================================

-- Per-finding chain counts
create or replace view public.v_finding_chain with (security_invoker = true) as
select f.id, f.organization_id,
       count(distinct fe.evidence_id) filter (where e.archived_at is null)                                   as evidence_count,
       count(distinct fe.evidence_id) filter (where e.archived_at is null and e.verification_status = 'verified') as verified_evidence_count,
       count(distinct rf.recommendation_id)                                                                    as recommendation_count
  from public.findings f
  left join public.finding_evidence fe on fe.finding_id = f.id
  left join public.evidence e on e.id = fe.evidence_id
  left join public.recommendation_findings rf on rf.finding_id = f.id
 group by f.id, f.organization_id;

-- Per-resource risk view: levels + open findings
create or replace view public.v_resource_risk with (security_invoker = true) as
select r.id, r.organization_id,
       (r.importance_level * r.dependency_level * r.replacement_difficulty) as exposure_score,
       count(distinct fr.finding_id) filter (where f.status not in ('verified','closed') and f.archived_at is null) as open_findings,
       coalesce(max(f.severity) filter (where f.status not in ('verified','closed') and f.archived_at is null), 0) as max_open_severity,
       (select count(*) from public.resource_dependencies d where d.to_resource_id = r.id) as dependents,
       (select count(*) from public.resource_dependencies d where d.to_resource_id = r.id and d.is_single_point) as single_point_dependents
  from public.resources r
  left join public.finding_resources fr on fr.resource_id = r.id
  left join public.findings f on f.id = fr.finding_id
 group by r.id, r.organization_id;

grant select on public.v_finding_chain, public.v_resource_risk to authenticated;
revoke all on public.v_finding_chain, public.v_resource_risk from anon;

-- ---------------------------------------------------------------------
-- Dashboard summary
-- ---------------------------------------------------------------------
create or replace function public.dashboard_summary(p_org uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_totals jsonb;
  v_alerts jsonb;
  v_actions jsonb;
  v_flow jsonb;
  v_history jsonb;
  v_compare jsonb;
  v_principles jsonb;
  v_board jsonb;
begin
  if not app.is_member(p_org) then
    raise exception 'Không có quyền truy cập tổ chức này.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'resources',            (select count(*) from public.resources where organization_id = p_org and archived_at is null),
    'critical_dependencies',(select count(*) from public.resources r
                              where r.organization_id = p_org and r.archived_at is null
                                and ((r.importance_level >= 4 and r.dependency_level >= 4)
                                     or exists (select 1 from public.resource_dependencies d
                                                 where d.to_resource_id = r.id and d.is_single_point))),
    'bottlenecks',          (select count(*) from public.findings where organization_id = p_org and archived_at is null
                              and kind in ('bottleneck','process_delay') and status not in ('verified','closed')),
    'open_issues',          (select count(*) from public.findings where organization_id = p_org and archived_at is null
                              and status not in ('verified','closed')),
    'evidence',             (select count(*) from public.evidence where organization_id = p_org and archived_at is null),
    'evidence_verified',    (select count(*) from public.evidence where organization_id = p_org and archived_at is null
                              and verification_status = 'verified'),
    'recommendations_open', (select count(*) from public.recommendations where organization_id = p_org and archived_at is null
                              and status in ('proposed','accepted','in_progress')),
    'decisions_active',     (select count(*) from public.decisions where organization_id = p_org and archived_at is null
                              and status in ('decided','implementing')),
    'outcomes_verified',    (select count(*) from public.outcomes where organization_id = p_org and verification_status = 'verified'),
    'departments',          (select count(*) from public.departments where organization_id = p_org and archived_at is null),
    'employees',            (select count(*) from public.employees where organization_id = p_org and archived_at is null),
    -- Phase 2 metrics: no data source yet → null means "Chưa có dữ liệu"
    'inventory_imbalance',  null,
    'outstanding_receivables', null
  ) into v_totals;

  -- Alerts: rules over stored records only
  with a as (
    -- critical resource with single-point dependents
    select 'single_point' as type, 5 as severity, r.id as ref_id, 'resource' as ref_type,
           r.code || ' · ' || r.name as subject,
           (select count(*) from public.resource_dependencies d where d.to_resource_id = r.id and d.is_single_point)::int as n
      from public.resources r
     where r.organization_id = p_org and r.archived_at is null and r.importance_level >= 4
       and exists (select 1 from public.resource_dependencies d where d.to_resource_id = r.id and d.is_single_point)
    union all
    -- critical personnel hard to replace
    select 'key_person', 4, r.id, 'resource', r.code || ' · ' || r.name, r.replacement_difficulty::int
      from public.resources r
     where r.organization_id = p_org and r.archived_at is null and r.category = 'personnel'
       and r.importance_level >= 4 and r.replacement_difficulty >= 4
    union all
    -- critical resource without owner
    select 'no_owner', 3, r.id, 'resource', r.code || ' · ' || r.name, 0
      from public.resources r
     where r.organization_id = p_org and r.archived_at is null and r.importance_level >= 4 and r.owner_employee_id is null
    union all
    -- severe finding open > 14 days
    select 'stale_severe_finding', f.severity::int, f.id, 'finding', f.code || ' · ' || f.title,
           (current_date - f.created_at::date)::int
      from public.findings f
     where f.organization_id = p_org and f.archived_at is null and f.severity >= 4
       and f.status not in ('verified','closed') and f.created_at < now() - interval '14 days'
    union all
    -- finding still without evidence
    select 'finding_without_evidence', 2, f.id, 'finding', f.code || ' · ' || f.title, 0
      from public.findings f
     where f.organization_id = p_org and f.archived_at is null and f.status = 'detected'
       and not exists (select 1 from public.finding_evidence fe where fe.finding_id = f.id)
    union all
    -- high-priority recommendation without a decision
    select 'recommendation_without_decision', 3, k.id, 'recommendation', k.code || ' · ' || k.title,
           (current_date - k.created_at::date)::int
      from public.recommendations k
     where k.organization_id = p_org and k.archived_at is null and k.priority >= 4
       and k.status in ('proposed','accepted')
       and not exists (select 1 from public.decision_recommendations dr where dr.recommendation_id = k.id)
  )
  select coalesce(jsonb_agg(to_jsonb(a) order by a.severity desc, a.subject), '[]'::jsonb)
    into v_alerts from (select * from a order by severity desc, subject limit 12) a;

  -- Recommended actions
  select coalesce(jsonb_agg(x order by (x->>'priority')::int desc, x->>'code'), '[]'::jsonb) into v_actions
  from (
    select jsonb_build_object(
      'id', k.id, 'code', k.code, 'title', k.title, 'rationale', k.rationale,
      'expected_benefit', k.expected_benefit, 'priority', k.priority, 'status', k.status,
      'responsible', emp.full_name,
      'finding_count', (select count(*) from public.recommendation_findings rf where rf.recommendation_id = k.id),
      'evidence_count', (select count(distinct fe.evidence_id) from public.recommendation_findings rf
                           join public.finding_evidence fe on fe.finding_id = rf.finding_id
                          where rf.recommendation_id = k.id),
      'verified_evidence_count', (select count(distinct fe.evidence_id) from public.recommendation_findings rf
                           join public.finding_evidence fe on fe.finding_id = rf.finding_id
                           join public.evidence e on e.id = fe.evidence_id and e.verification_status = 'verified'
                          where rf.recommendation_id = k.id)) as x
      from public.recommendations k
      left join public.employees emp on emp.id = k.responsible_employee_id
     where k.organization_id = p_org and k.archived_at is null and k.status in ('proposed','accepted','in_progress')
     order by k.priority desc, k.created_at
     limit 5
  ) s;

  -- Resource flow: resources by stage
  select coalesce(jsonb_agg(jsonb_build_object('stage', c.flow_stage, 'count', coalesce(n, 0)) order by c.ord), '[]'::jsonb)
    into v_flow
    from (values ('input',1),('operations',2),('distribution',3),('cash',4)) as c(flow_stage, ord)
    left join (select rc.flow_stage, count(*) n from public.resources r
                 join public.resource_categories rc on rc.key = r.category
                where r.organization_id = p_org and r.archived_at is null group by rc.flow_stage) t
      on t.flow_stage = c.flow_stage;

  -- Weekly history (last 12 weeks)
  select coalesce(jsonb_agg(jsonb_build_object(
           'week', to_char(w, 'YYYY-MM-DD'),
           'findings_new', (select count(*) from public.findings f where f.organization_id = p_org
                              and f.created_at >= w and f.created_at < w + interval '7 days'),
           'findings_resolved', (select count(*) from public.findings f where f.organization_id = p_org
                              and f.status in ('verified','closed')
                              and f.status_changed_at >= w and f.status_changed_at < w + interval '7 days'),
           'evidence_new', (select count(*) from public.evidence e where e.organization_id = p_org
                              and e.created_at >= w and e.created_at < w + interval '7 days'),
           'decisions_new', (select count(*) from public.decisions d where d.organization_id = p_org
                              and d.created_at >= w and d.created_at < w + interval '7 days')
         ) order by w), '[]'::jsonb)
    into v_history
    from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '7 days') w;

  -- Period comparison: last 30 days vs previous 30 days
  select jsonb_build_object(
    'current', jsonb_build_object(
      'findings_new', (select count(*) from public.findings where organization_id = p_org and created_at >= now() - interval '30 days'),
      'findings_resolved', (select count(*) from public.findings where organization_id = p_org and status in ('verified','closed') and status_changed_at >= now() - interval '30 days'),
      'evidence_new', (select count(*) from public.evidence where organization_id = p_org and created_at >= now() - interval '30 days'),
      'decisions_new', (select count(*) from public.decisions where organization_id = p_org and created_at >= now() - interval '30 days')),
    'previous', jsonb_build_object(
      'findings_new', (select count(*) from public.findings where organization_id = p_org and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'),
      'findings_resolved', (select count(*) from public.findings where organization_id = p_org and status in ('verified','closed') and status_changed_at >= now() - interval '60 days' and status_changed_at < now() - interval '30 days'),
      'evidence_new', (select count(*) from public.evidence where organization_id = p_org and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'),
      'decisions_new', (select count(*) from public.decisions where organization_id = p_org and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'))
  ) into v_compare;

  -- Open findings by principle
  select coalesce(jsonb_agg(jsonb_build_object('principle', p, 'count',
           (select count(*) from public.findings f where f.organization_id = p_org and f.archived_at is null
              and f.principle = p and f.status not in ('verified','closed'))) order by p), '[]'::jsonb)
    into v_principles from generate_series(13, 17) p;

  -- Board counts
  select coalesce(jsonb_object_agg(s, (select count(*) from public.findings f where f.organization_id = p_org
                                         and f.archived_at is null and f.status = s)), '{}'::jsonb)
    into v_board
    from unnest(array['detected','analyzed','approved','in_progress','verified','closed']) s;

  return jsonb_build_object('totals', v_totals, 'alerts', v_alerts, 'actions', v_actions, 'flow', v_flow,
                            'history', v_history, 'comparison', v_compare, 'principles', v_principles,
                            'board', v_board, 'generated_at', now());
end $$;

grant execute on function public.dashboard_summary(uuid) to authenticated;
revoke execute on function public.dashboard_summary(uuid) from anon, public;
