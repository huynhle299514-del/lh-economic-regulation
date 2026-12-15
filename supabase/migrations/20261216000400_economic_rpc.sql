-- =====================================================================
-- Phase 2 · Migration 4: atomic save for a purchase / sale with its lines
-- =====================================================================
create or replace function public.save_transaction(p_org uuid, p_id uuid, p jsonb, p_lines jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_type text := p->>'txn_type';
  l jsonb;
  v_keep uuid[];
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Giao dịch cần ít nhất một dòng hàng.' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.transactions (organization_id, txn_type, supplier_id, customer_id, department_id, document_date,
      due_date, settled_date, status, basis, external_ref, notes, created_by)
    values (p_org, v_type,
      case when v_type = 'purchase' then nullif(p->>'party_id','')::uuid end,
      case when v_type = 'sale' then nullif(p->>'party_id','')::uuid end,
      nullif(p->>'department_id','')::uuid, (p->>'document_date')::date,
      nullif(p->>'due_date','')::date, nullif(p->>'settled_date','')::date,
      coalesce(nullif(p->>'status',''), 'confirmed'), coalesce(nullif(p->>'basis',''), 'actual'),
      nullif(p->>'external_ref',''), nullif(p->>'notes',''), auth.uid())
    returning id, txn_type into v_id, v_type;
  else
    update public.transactions set
      supplier_id = case when txn_type = 'purchase' then nullif(p->>'party_id','')::uuid end,
      customer_id = case when txn_type = 'sale' then nullif(p->>'party_id','')::uuid end,
      department_id = nullif(p->>'department_id','')::uuid,
      document_date = (p->>'document_date')::date,
      due_date = nullif(p->>'due_date','')::date,
      settled_date = nullif(p->>'settled_date','')::date,
      status = coalesce(nullif(p->>'status',''), status),
      basis = coalesce(nullif(p->>'basis',''), basis),
      external_ref = nullif(p->>'external_ref',''),
      notes = nullif(p->>'notes','')
    where id = p_id and organization_id = p_org
    returning id into v_id;
    if v_id is null then raise exception 'Không tìm thấy giao dịch.' using errcode = 'P0002'; end if;
  end if;

  select coalesce(array_agg((x->>'id')::uuid), '{}') into v_keep
    from jsonb_array_elements(p_lines) x where nullif(x->>'id','') is not null;
  delete from public.transaction_lines where transaction_id = v_id and id <> all(v_keep);

  for l in select * from jsonb_array_elements(p_lines) loop
    if nullif(l->>'id','') is not null then
      update public.transaction_lines set
        product_id = (l->>'product_id')::uuid, warehouse_id = (l->>'warehouse_id')::uuid,
        quantity = (l->>'quantity')::numeric, unit_price = (l->>'unit_price')::numeric
      where id = (l->>'id')::uuid and transaction_id = v_id;
    else
      insert into public.transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price)
      values (p_org, v_id, (l->>'product_id')::uuid, (l->>'warehouse_id')::uuid, (l->>'quantity')::numeric, (l->>'unit_price')::numeric);
    end if;
  end loop;
  return v_id;
end $$;

grant execute on function public.save_transaction(uuid, uuid, jsonb, jsonb) to authenticated;
revoke execute on function public.save_transaction(uuid, uuid, jsonb, jsonb) from anon, public;

-- Put any registered bottleneck into the evidence chain: the registry entry
-- becomes evidence (an observation with its measurements) and a draft finding.
create or replace function public.create_finding_from_bottleneck(p_org uuid, p_bottleneck uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  b record;
  v_ev uuid;
  v_f uuid;
begin
  if not app.can_write(p_org) then
    raise exception 'Bạn không có quyền ghi nhận phát hiện.' using errcode = '42501';
  end if;
  select * into b from public.bottlenecks where id = p_bottleneck and organization_id = p_org;
  if not found then raise exception 'Không tìm thấy điểm nghẽn.' using errcode = 'P0002'; end if;
  if b.finding_id is not null then return b.finding_id; end if;

  insert into public.evidence (organization_id, title, description, source_type, source_description, data_ref,
                               collected_at, basis, data_origin, created_by)
  values (p_org, left('Đo lường điểm nghẽn: ' || b.title, 300),
          concat_ws(' ', b.description,
                    case when b.queue_size is not null then format('Hàng chờ: %s.', b.queue_size) end,
                    case when b.avg_delay_days is not null then format('Chậm trung bình %s ngày.', b.avg_delay_days) end),
          'observation',
          'Sổ đăng ký điểm nghẽn ' || b.code || ', đo ngày ' || to_char(b.measured_at, 'DD/MM/YYYY') || '.',
          jsonb_build_object('rule', 'bottleneck', 'signal_key', 'bottleneck:' || b.id, 'bottleneck_id', b.id,
                             'queue_size', b.queue_size, 'avg_delay_days', b.avg_delay_days, 'measured_at', b.measured_at),
          b.measured_at, b.measurement_basis, 'system', auth.uid())
  returning id into v_ev;

  insert into public.findings (organization_id, title, description, kind, principle, assertion_type, severity,
                               impact_amount, impact_basis, department_id, responsible_employee_id, data_origin, created_by)
  values (p_org, left('Điểm nghẽn: ' || b.title, 300), b.description, 'bottleneck', 17, 'hypothesis', b.severity,
          b.impact_amount, b.impact_basis, b.department_id, b.owner_employee_id, 'system', auth.uid())
  returning id into v_f;

  insert into public.finding_evidence (organization_id, finding_id, evidence_id, relevance_note)
  values (p_org, v_f, v_ev, 'Số đo trong sổ đăng ký điểm nghẽn.');
  if b.resource_id is not null then
    insert into public.finding_resources (organization_id, finding_id, resource_id) values (p_org, v_f, b.resource_id);
  end if;
  update public.bottlenecks set finding_id = v_f where id = b.id;
  return v_f;
end $$;

grant execute on function public.create_finding_from_bottleneck(uuid, uuid) to authenticated;
revoke execute on function public.create_finding_from_bottleneck(uuid, uuid) from anon, public;
