-- =====================================================================
-- Migration 3: evidence-chain integrity, status transitions, role gates
-- DATABASE_DESIGN §6. Messages are Vietnamese because the UI shows them.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Finding rules
--   * cannot leave 'detected' without >= 1 active evidence
--   * assertion_type = 'fact' requires >= 1 verified active evidence
-- ---------------------------------------------------------------------
create or replace function app.check_finding(p_finding uuid) returns void
language plpgsql as $$
declare
  f record;
  n_ev int;
  n_verified int;
begin
  select id, code, status, assertion_type, archived_at into f from public.findings where id = p_finding;
  if not found then return; end if;

  select count(*), count(*) filter (where e.verification_status = 'verified')
    into n_ev, n_verified
    from public.finding_evidence fe
    join public.evidence e on e.id = fe.evidence_id
   where fe.finding_id = p_finding and e.archived_at is null;

  if f.status <> 'detected' and n_ev = 0 then
    raise exception 'Phát hiện % cần ít nhất 1 bằng chứng trước khi chuyển khỏi trạng thái "Phát hiện".', f.code
      using errcode = 'P0001', hint = 'chain.finding_requires_evidence';
  end if;
  if f.assertion_type = 'fact' and n_verified = 0 then
    raise exception 'Phát hiện % được ghi là "Sự thật" nên cần ít nhất 1 bằng chứng đã xác minh. Hãy xác minh bằng chứng hoặc đổi thành "Giả thuyết".', f.code
      using errcode = 'P0001', hint = 'chain.fact_requires_verified_evidence';
  end if;
end $$;

create or replace function app.trg_check_finding() returns trigger
language plpgsql as $$
begin
  if tg_table_name = 'findings' then
    perform app.check_finding((to_jsonb(new)->>'id')::uuid);
  elsif tg_table_name = 'finding_evidence' then
    perform app.check_finding((to_jsonb(old)->>'finding_id')::uuid);
  elsif tg_table_name = 'evidence' then
    perform app.check_finding(fe.finding_id)
       from public.finding_evidence fe where fe.evidence_id = (to_jsonb(new)->>'id')::uuid;
  end if;
  return null;
end $$;

create constraint trigger findings_chain after insert or update on public.findings
  deferrable initially deferred for each row execute function app.trg_check_finding();
create constraint trigger finding_evidence_chain after delete on public.finding_evidence
  deferrable initially deferred for each row execute function app.trg_check_finding();
create constraint trigger evidence_chain after update of verification_status, archived_at on public.evidence
  deferrable initially deferred for each row execute function app.trg_check_finding();

-- ---------------------------------------------------------------------
-- Recommendation rule: >= 1 linked finding
-- ---------------------------------------------------------------------
create or replace function app.trg_check_recommendation() returns trigger
language plpgsql as $$
declare
  v_id uuid := case when tg_table_name = 'recommendations' then (to_jsonb(new)->>'id')::uuid else (to_jsonb(old)->>'recommendation_id')::uuid end;
  v_code text;
begin
  select code into v_code from public.recommendations where id = v_id;
  if not found then return null; end if;   -- recommendation itself deleted
  if not exists (select 1 from public.recommendation_findings where recommendation_id = v_id) then
    raise exception 'Khuyến nghị % phải liên kết với ít nhất 1 phát hiện.', v_code
      using errcode = 'P0001', hint = 'chain.recommendation_requires_finding';
  end if;
  return null;
end $$;

create constraint trigger recommendations_chain after insert or update on public.recommendations
  deferrable initially deferred for each row execute function app.trg_check_recommendation();
create constraint trigger recommendation_findings_chain after delete on public.recommendation_findings
  deferrable initially deferred for each row execute function app.trg_check_recommendation();

-- ---------------------------------------------------------------------
-- Decision rule: once decided, >= 1 supporting evidence
-- ---------------------------------------------------------------------
create or replace function app.trg_check_decision() returns trigger
language plpgsql as $$
declare
  v_id uuid := case when tg_table_name = 'decisions' then (to_jsonb(new)->>'id')::uuid else (to_jsonb(old)->>'decision_id')::uuid end;
  d record;
begin
  select code, status into d from public.decisions where id = v_id;
  if not found then return null; end if;
  if d.status <> 'draft' and not exists (
      select 1 from public.decision_evidence de join public.evidence e on e.id = de.evidence_id
       where de.decision_id = v_id and e.archived_at is null) then
    raise exception 'Quyết định % cần ít nhất 1 bằng chứng hỗ trợ trước khi được ban hành.', d.code
      using errcode = 'P0001', hint = 'chain.decision_requires_evidence';
  end if;
  return null;
end $$;

create constraint trigger decisions_chain after insert or update on public.decisions
  deferrable initially deferred for each row execute function app.trg_check_decision();
create constraint trigger decision_evidence_chain after delete on public.decision_evidence
  deferrable initially deferred for each row execute function app.trg_check_decision();

-- ---------------------------------------------------------------------
-- Archived evidence / findings / recommendations cannot be newly linked
-- ---------------------------------------------------------------------
create or replace function app.trg_no_archived_links() returns trigger
language plpgsql as $$
declare
  j jsonb := to_jsonb(new);
begin
  if j ? 'evidence_id'
     and exists (select 1 from public.evidence where id = (j->>'evidence_id')::uuid and archived_at is not null) then
    raise exception 'Không thể liên kết bằng chứng đã lưu trữ.' using errcode = 'P0001', hint = 'chain.archived_link';
  end if;
  if tg_table_name = 'recommendation_findings'
     and exists (select 1 from public.findings where id = (j->>'finding_id')::uuid and archived_at is not null) then
    raise exception 'Không thể liên kết phát hiện đã lưu trữ.' using errcode = 'P0001', hint = 'chain.archived_link';
  end if;
  if j ? 'recommendation_id' and tg_table_name = 'decision_recommendations'
     and exists (select 1 from public.recommendations where id = (j->>'recommendation_id')::uuid and archived_at is not null) then
    raise exception 'Không thể liên kết khuyến nghị đã lưu trữ.' using errcode = 'P0001', hint = 'chain.archived_link';
  end if;
  return new;
end $$;

create trigger finding_evidence_no_archived before insert on public.finding_evidence
  for each row execute function app.trg_no_archived_links();
create trigger decision_evidence_no_archived before insert on public.decision_evidence
  for each row execute function app.trg_no_archived_links();
create trigger recommendation_findings_no_archived before insert on public.recommendation_findings
  for each row execute function app.trg_no_archived_links();
create trigger decision_recommendations_no_archived before insert on public.decision_recommendations
  for each row execute function app.trg_no_archived_links();

-- ---------------------------------------------------------------------
-- Finding status machine (improvement board)
-- Detected → Analyzed → Approved → In Progress → Verified → Closed
-- forward one step at a time; back to any earlier step; 'closed' from
-- any step with a note. Approve / verify / close need a governor role.
-- ---------------------------------------------------------------------
create or replace function app.trg_finding_status() returns trigger
language plpgsql as $$
declare
  steps text[] := array['detected','analyzed','approved','in_progress','verified','closed'];
  o int; n int;
begin
  if current_setting('app.seeding', true) = 'on' then return new; end if;
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'detected' and auth.uid() is not null then
      raise exception 'Phát hiện mới phải bắt đầu ở trạng thái "Phát hiện".' using errcode = 'P0001', hint = 'status.invalid_start';
    end if;
    new.status_changed_at := now();
    return new;
  end if;

  o := array_position(steps, old.status);
  n := array_position(steps, new.status);
  if new.status = 'closed' then
    if coalesce(trim(new.status_note), '') = '' and o < 4 then
      raise exception 'Cần ghi chú lý do khi đóng phát hiện trước khi được xác minh.' using errcode = 'P0001', hint = 'status.close_needs_note';
    end if;
  elsif n > o + 1 then
    raise exception 'Chỉ có thể chuyển phát hiện sang bước kế tiếp (từ "%" sang bước sau đó).', old.status
      using errcode = 'P0001', hint = 'status.skip_not_allowed';
  end if;
  if new.status in ('approved','verified','closed') and auth.uid() is not null
     and not app.can_govern(new.organization_id) then
    raise exception 'Chỉ Chủ sở hữu hoặc Quản trị viên mới được phê duyệt, xác minh hoặc đóng phát hiện.'
      using errcode = '42501', hint = 'status.role_required';
  end if;
  new.status_changed_at := now();
  return new;
end $$;

create trigger findings_status before insert or update of status on public.findings
  for each row execute function app.trg_finding_status();

create or replace function app.trg_simple_status_changed() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  return new;
end $$;
create trigger recommendations_status before insert or update of status on public.recommendations
  for each row execute function app.trg_simple_status_changed();

create or replace function app.trg_decision_status() returns trigger
language plpgsql as $$
begin
  if current_setting('app.seeding', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status <> 'draft' and auth.uid() is not null and not app.can_govern(new.organization_id) then
      raise exception 'Chỉ Chủ sở hữu hoặc Quản trị viên mới được ban hành quyết định.'
        using errcode = '42501', hint = 'status.role_required';
    end if;
    if new.status <> 'draft' and new.decided_by is null then
      new.decided_by := auth.uid();
    end if;
    new.status_changed_at := now();
  end if;
  return new;
end $$;
create trigger decisions_status before insert or update of status on public.decisions
  for each row execute function app.trg_decision_status();

-- ---------------------------------------------------------------------
-- Verification gates (evidence, outcomes)
-- ---------------------------------------------------------------------
create or replace function app.trg_verification() returns trigger
language plpgsql as $$
begin
  if current_setting('app.seeding', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' or new.verification_status is distinct from old.verification_status then
    if new.verification_status <> 'unverified' and auth.uid() is not null
       and not app.can_govern(new.organization_id) then
      raise exception 'Chỉ Chủ sở hữu hoặc Quản trị viên mới được xác minh.'
        using errcode = '42501', hint = 'verify.role_required';
    end if;
    if new.verification_status = 'unverified' then
      new.verified_by := null; new.verified_at := null;
    else
      new.verified_by := coalesce(auth.uid(), new.verified_by);
      new.verified_at := now();
    end if;
  end if;
  return new;
end $$;

create trigger evidence_verification before insert or update of verification_status on public.evidence
  for each row execute function app.trg_verification();
create trigger outcomes_verification before insert or update of verification_status on public.outcomes
  for each row execute function app.trg_verification();
