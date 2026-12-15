-- =====================================================================
-- Phase 2 · Migration 2: economic metrics, signals, dashboard
-- Every metric reads stored records only, with RLS applied (security
-- invoker). Metrics use confirmed transactions with basis = 'actual';
-- estimates and forecasts are reported separately and never mixed in.
-- When inputs are missing a metric is NULL with a reason, never zero.
-- =====================================================================

create or replace function app.fmt_num(n numeric) returns text
language sql immutable as $$
  select case when n is null then '—' else replace(to_char(round(n), 'FM999G999G999G999G990'), ',', '.') end
$$;

-- ---------------------------------------------------------------------
-- Inventory position per product and warehouse (actual ledger)
-- ---------------------------------------------------------------------
create or replace view public.v_inventory_position with (security_invoker = true) as
select m.organization_id, m.product_id, m.warehouse_id,
       sum(m.quantity)                                   as on_hand,
       sum(m.value)                                      as value,
       max(m.movement_date) filter (where m.quantity > 0) as last_in,
       max(m.movement_date) filter (where m.quantity < 0) as last_out
  from public.inventory_movements m
 where m.basis = 'actual'
 group by m.organization_id, m.product_id, m.warehouse_id;
grant select on public.v_inventory_position to authenticated;
revoke all on public.v_inventory_position from anon;

-- ---------------------------------------------------------------------
-- Inventory aging: on-hand stock is assigned to the most recent receipts
-- first (FIFO), valued at the moving average cost so it reconciles with
-- the inventory value.
-- ---------------------------------------------------------------------
create or replace function public.inventory_aging(p_org uuid, p_as_of date default current_date)
returns table (product_id uuid, warehouse_id uuid, receipt_date date, age_days integer, quantity numeric, value numeric)
language sql stable security invoker set search_path = '' as $$
  with pos as (
    select m.product_id, m.warehouse_id, sum(m.quantity) as on_hand, sum(m.value) as val
      from public.inventory_movements m
     where m.organization_id = p_org and m.basis = 'actual' and m.movement_date <= p_as_of
     group by m.product_id, m.warehouse_id
    having sum(m.quantity) > 0
  ), rec as (
    select m.product_id, m.warehouse_id, m.movement_date, m.quantity,
           sum(m.quantity) over (partition by m.product_id, m.warehouse_id
                                 order by m.movement_date desc, m.created_at desc, m.id
                                 rows unbounded preceding) as cum
      from public.inventory_movements m
     where m.organization_id = p_org and m.basis = 'actual' and m.quantity > 0 and m.movement_date <= p_as_of
  )
  select r.product_id, r.warehouse_id, r.movement_date, (p_as_of - r.movement_date)::int,
         least(r.quantity, p.on_hand - (r.cum - r.quantity)),
         round(least(r.quantity, p.on_hand - (r.cum - r.quantity)) * greatest(p.val, 0) / p.on_hand, 2)
    from rec r
    join pos p on p.product_id = r.product_id and p.warehouse_id = r.warehouse_id
   where r.cum - r.quantity < p.on_hand
$$;

-- ---------------------------------------------------------------------
-- Working capital and cash conversion cycle
-- ---------------------------------------------------------------------
create or replace function public.working_capital(p_org uuid, p_as_of date default current_date, p_days integer default 90)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_from date := p_as_of - p_days + 1;
  v_days integer := p_days;
  v_source text;
  v_basis text := 'actual';
  v_rev numeric; v_cogs numeric; v_purch numeric;
  v_inv numeric; v_ar numeric; v_ar_overdue numeric; v_ap numeric; v_ap_overdue numeric;
  v_n_sales integer := 0; v_n_purch integer := 0;
  v_has_ledger boolean;
  v_est_rev numeric; v_est_purch numeric;
  r record;
  v_reasons jsonb := '{}'::jsonb;
  v_dio numeric; v_dso numeric; v_dpo numeric;
begin
  if not app.is_member(p_org) then
    raise exception 'Không có quyền truy cập tổ chức này.' using errcode = '42501';
  end if;

  v_has_ledger := exists (select 1 from public.transactions where organization_id = p_org and status = 'confirmed' and basis = 'actual')
               or exists (select 1 from public.inventory_movements where organization_id = p_org and basis = 'actual');

  -- estimates and forecasts in the period, reported apart from actuals
  select sum(total_amount) filter (where txn_type = 'sale'), sum(total_amount) filter (where txn_type = 'purchase')
    into v_est_rev, v_est_purch
    from public.transactions
   where organization_id = p_org and status <> 'cancelled' and basis <> 'actual'
     and document_date between v_from and p_as_of + 90;

  if v_has_ledger then
    v_source := 'ledger';
    select coalesce(sum(total_amount) filter (where txn_type = 'sale'), 0),
           coalesce(sum(cost_amount)  filter (where txn_type = 'sale'), 0),
           coalesce(sum(total_amount) filter (where txn_type = 'purchase'), 0),
           count(*) filter (where txn_type = 'sale'), count(*) filter (where txn_type = 'purchase')
      into v_rev, v_cogs, v_purch, v_n_sales, v_n_purch
      from public.transactions
     where organization_id = p_org and status = 'confirmed' and basis = 'actual'
       and document_date between v_from and p_as_of;

    select coalesce(sum(value), 0) into v_inv
      from public.inventory_movements
     where organization_id = p_org and basis = 'actual' and movement_date <= p_as_of;

    select coalesce(sum(total_amount) filter (where txn_type = 'sale'), 0),
           coalesce(sum(total_amount) filter (where txn_type = 'sale' and due_date < p_as_of), 0),
           coalesce(sum(total_amount) filter (where txn_type = 'purchase'), 0),
           coalesce(sum(total_amount) filter (where txn_type = 'purchase' and due_date < p_as_of), 0)
      into v_ar, v_ar_overdue, v_ap, v_ap_overdue
      from public.transactions
     where organization_id = p_org and status = 'confirmed' and basis = 'actual'
       and document_date <= p_as_of and (settled_date is null or settled_date > p_as_of);
  else
    -- fall back to period figures entered by hand (latest period ending on or before the date)
    for r in
      select distinct on (metric) metric, amount, basis, period_start, period_end
        from public.financial_records
       where organization_id = p_org and period_end <= p_as_of
       order by metric, period_end desc, created_at desc
    loop
      v_source := 'financial_records';
      if r.basis <> 'actual' then v_basis := 'estimate'; end if;
      case r.metric
        when 'revenue' then v_rev := r.amount; v_days := r.period_end - r.period_start + 1; v_from := r.period_start;
        when 'cogs' then v_cogs := r.amount;
        when 'purchases' then v_purch := r.amount;
        when 'inventory_value' then v_inv := r.amount;
        when 'accounts_receivable' then v_ar := r.amount;
        when 'accounts_payable' then v_ap := r.amount;
        else null;
      end case;
    end loop;
  end if;

  if v_source is null then
    return jsonb_build_object('source', null, 'basis', null, 'period_from', v_from, 'period_to', p_as_of, 'days', p_days,
      'reasons', jsonb_build_object('all', 'no_data'),
      'estimates', jsonb_build_object('revenue', v_est_rev, 'purchases', v_est_purch));
  end if;

  if v_inv is null then v_reasons := v_reasons || '{"dio":"no_inventory"}';
  elsif coalesce(v_cogs, 0) <= 0 then v_reasons := v_reasons || '{"dio":"no_cogs"}';
  else v_dio := round(v_inv / v_cogs * v_days, 1); end if;

  if v_ar is null then v_reasons := v_reasons || '{"dso":"no_receivables"}';
  elsif coalesce(v_rev, 0) <= 0 then v_reasons := v_reasons || '{"dso":"no_revenue"}';
  else v_dso := round(v_ar / v_rev * v_days, 1); end if;

  if v_ap is null then v_reasons := v_reasons || '{"dpo":"no_payables"}';
  elsif coalesce(v_cogs, 0) <= 0 then v_reasons := v_reasons || '{"dpo":"no_cogs"}';
  else v_dpo := round(v_ap / v_cogs * v_days, 1); end if;

  return jsonb_build_object(
    'source', v_source, 'basis', v_basis,
    'period_from', v_from, 'period_to', p_as_of, 'days', v_days,
    'sales_count', v_n_sales, 'purchase_count', v_n_purch,
    'revenue', v_rev, 'cogs', v_cogs,
    'gross_margin', case when v_rev is not null and v_cogs is not null then v_rev - v_cogs end,
    'gross_margin_pct', case when coalesce(v_rev, 0) > 0 and v_cogs is not null then round((v_rev - v_cogs) / v_rev * 100, 1) end,
    'purchases', v_purch,
    'inventory_value', v_inv,
    'receivables', v_ar, 'receivables_overdue', v_ar_overdue,
    'payables', v_ap, 'payables_overdue', v_ap_overdue,
    'working_capital', case when v_inv is not null and v_ar is not null and v_ap is not null then v_inv + v_ar - v_ap end,
    'dio', v_dio, 'dso', v_dso, 'dpo', v_dpo,
    'ccc', case when v_dio is not null and v_dso is not null and v_dpo is not null then v_dio + v_dso - v_dpo end,
    'reasons', v_reasons,
    'estimates', jsonb_build_object('revenue', v_est_rev, 'purchases', v_est_purch)
  );
end $$;

-- ---------------------------------------------------------------------
-- Monthly flows (actual) with estimates shown apart
-- ---------------------------------------------------------------------
create or replace function public.monthly_flows(p_org uuid, p_months integer default 6)
returns table (month date, revenue numeric, cogs numeric, gross_margin numeric, purchases numeric,
               sales_count bigint, purchase_count bigint, revenue_estimate numeric, purchases_estimate numeric)
language sql stable security invoker set search_path = '' as $$
  with m as (
    select generate_series(date_trunc('month', current_date) - make_interval(months => p_months - 1),
                           date_trunc('month', current_date), interval '1 month')::date as month
  )
  select m.month,
         coalesce(sum(t.total_amount) filter (where t.txn_type = 'sale' and t.basis = 'actual'), 0),
         coalesce(sum(t.cost_amount)  filter (where t.txn_type = 'sale' and t.basis = 'actual'), 0),
         coalesce(sum(t.total_amount - t.cost_amount) filter (where t.txn_type = 'sale' and t.basis = 'actual'), 0),
         coalesce(sum(t.total_amount) filter (where t.txn_type = 'purchase' and t.basis = 'actual'), 0),
         count(t.id) filter (where t.txn_type = 'sale' and t.basis = 'actual'),
         count(t.id) filter (where t.txn_type = 'purchase' and t.basis = 'actual'),
         sum(t.total_amount) filter (where t.txn_type = 'sale' and t.basis <> 'actual'),
         sum(t.total_amount) filter (where t.txn_type = 'purchase' and t.basis <> 'actual')
    from m
    left join public.transactions t
      on t.organization_id = p_org and t.status <> 'cancelled'
     and (t.status = 'confirmed' or t.basis <> 'actual')
     and date_trunc('month', t.document_date) = m.month
   group by m.month
   order by m.month
$$;

-- ---------------------------------------------------------------------
-- Cost and margin by product and by customer (actual sales)
-- ---------------------------------------------------------------------
create or replace function public.product_margin(p_org uuid, p_from date, p_to date default current_date)
returns table (product_id uuid, code text, name text, category text, unit text,
               qty_sold numeric, revenue numeric, cost numeric, margin numeric, margin_pct numeric, last_sale date)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.code, p.name, p.category, p.unit,
         sum(l.quantity), sum(l.amount), sum(l.cost_amount), sum(l.amount - l.cost_amount),
         case when sum(l.amount) > 0 then round(sum(l.amount - l.cost_amount) / sum(l.amount) * 100, 1) end,
         max(t.document_date)
    from public.transaction_lines l
    join public.transactions t on t.id = l.transaction_id
    join public.products p on p.id = l.product_id
   where t.organization_id = p_org and t.txn_type = 'sale' and t.status = 'confirmed' and t.basis = 'actual'
     and t.document_date between p_from and p_to
   group by p.id, p.code, p.name, p.category, p.unit
$$;

create or replace function public.customer_margin(p_org uuid, p_from date, p_to date default current_date)
returns table (customer_id uuid, code text, name text, revenue numeric, cost numeric, margin numeric, margin_pct numeric,
               sales_count bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.code, c.name, sum(t.total_amount), sum(t.cost_amount), sum(t.total_amount - t.cost_amount),
         case when sum(t.total_amount) > 0 then round(sum(t.total_amount - t.cost_amount) / sum(t.total_amount) * 100, 1) end,
         count(*)
    from public.transactions t
    join public.customers c on c.id = t.customer_id
   where t.organization_id = p_org and t.txn_type = 'sale' and t.status = 'confirmed' and t.basis = 'actual'
     and t.document_date between p_from and p_to
   group by c.id, c.code, c.name
$$;

-- ---------------------------------------------------------------------
-- Receivables by customer with aging buckets (days past due)
-- ---------------------------------------------------------------------
create or replace function public.receivables(p_org uuid, p_as_of date default current_date)
returns table (customer_id uuid, code text, name text, credit_terms_days integer, credit_limit numeric,
               outstanding numeric, not_due numeric, overdue_1_30 numeric, overdue_31_60 numeric,
               overdue_61_90 numeric, overdue_90_plus numeric, max_days_overdue integer, open_invoices bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.code, c.name, c.credit_terms_days, c.credit_limit,
         sum(t.total_amount),
         coalesce(sum(t.total_amount) filter (where coalesce(t.due_date, t.document_date) >= p_as_of), 0),
         coalesce(sum(t.total_amount) filter (where p_as_of - t.due_date between 1 and 30), 0),
         coalesce(sum(t.total_amount) filter (where p_as_of - t.due_date between 31 and 60), 0),
         coalesce(sum(t.total_amount) filter (where p_as_of - t.due_date between 61 and 90), 0),
         coalesce(sum(t.total_amount) filter (where p_as_of - t.due_date > 90), 0),
         greatest(max(p_as_of - t.due_date), 0),
         count(*)
    from public.transactions t
    join public.customers c on c.id = t.customer_id
   where t.organization_id = p_org and t.txn_type = 'sale' and t.status = 'confirmed' and t.basis = 'actual'
     and t.document_date <= p_as_of and (t.settled_date is null or t.settled_date > p_as_of)
   group by c.id, c.code, c.name, c.credit_terms_days, c.credit_limit
$$;

-- ---------------------------------------------------------------------
-- Purchase price by product and month (procurement timing)
-- ---------------------------------------------------------------------
create or replace function public.purchase_prices(p_org uuid, p_months integer default 6)
returns table (product_id uuid, month date, avg_price numeric, quantity numeric, purchases bigint)
language sql stable security invoker set search_path = '' as $$
  select l.product_id, date_trunc('month', t.document_date)::date,
         round(sum(l.amount) / nullif(sum(l.quantity), 0), 0), sum(l.quantity), count(distinct t.id)
    from public.transaction_lines l
    join public.transactions t on t.id = l.transaction_id
   where t.organization_id = p_org and t.txn_type = 'purchase' and t.status = 'confirmed' and t.basis = 'actual'
     and t.document_date >= date_trunc('month', current_date) - make_interval(months => p_months - 1)
   group by l.product_id, date_trunc('month', t.document_date)
$$;

-- ---------------------------------------------------------------------
-- Concentration of purchases (per product category) and of revenue
-- ---------------------------------------------------------------------
create or replace function public.concentration(p_org uuid, p_days integer default 180)
returns table (kind text, scope text, party_id uuid, code text, name text, resource_id uuid,
               amount numeric, scope_total numeric, share numeric, scope_share_of_total numeric)
language sql stable security invoker set search_path = '' as $$
  with purch as (
    select coalesce(p.category, 'Khác') as scope, s.id, s.code, s.name, s.resource_id, sum(l.amount) as amount
      from public.transaction_lines l
      join public.transactions t on t.id = l.transaction_id
      join public.products p on p.id = l.product_id
      join public.suppliers s on s.id = t.supplier_id
     where t.organization_id = p_org and t.txn_type = 'purchase' and t.status = 'confirmed' and t.basis = 'actual'
       and t.document_date > current_date - p_days
     group by 1, s.id, s.code, s.name, s.resource_id
  ), purch_tot as (select sum(amount) as total from purch),
  sales as (
    select c.id, c.code, c.name, c.resource_id, sum(t.total_amount) as amount
      from public.transactions t
      join public.customers c on c.id = t.customer_id
     where t.organization_id = p_org and t.txn_type = 'sale' and t.status = 'confirmed' and t.basis = 'actual'
       and t.document_date > current_date - p_days
     group by c.id, c.code, c.name, c.resource_id
  )
  select 'supplier', x.scope, x.id, x.code, x.name, x.resource_id, x.amount,
         sum(x.amount) over (partition by x.scope),
         round(x.amount / nullif(sum(x.amount) over (partition by x.scope), 0), 4),
         round(sum(x.amount) over (partition by x.scope) / nullif((select total from purch_tot), 0), 4)
    from purch x
  union all
  select 'customer', 'all', y.id, y.code, y.name, y.resource_id, y.amount,
         sum(y.amount) over (),
         round(y.amount / nullif(sum(y.amount) over (), 0), 4),
         1
    from sales y
$$;

-- ---------------------------------------------------------------------
-- Signals: rule-based detectors over stored data. Each signal can be
-- turned into a draft finding (hypothesis) with the data as evidence.
-- ---------------------------------------------------------------------
create or replace function public.economic_signals(p_org uuid)
returns table (signal_key text, kind text, principle smallint, severity smallint, title text, detail text,
               amount numeric, basis text, resource_id uuid, data_ref jsonb, finding_id uuid)
language sql stable security invoker set search_path = '' as $$
  with stock as (
    select p.id, p.code, p.name, p.unit, p.reorder_point, p.resource_id,
           coalesce(sum(v.on_hand), 0) as on_hand
      from public.products p
      left join public.v_inventory_position v on v.product_id = p.id
     where p.organization_id = p_org and p.archived_at is null
     group by p.id
  ), aged as (
    select a.product_id, sum(a.value) as value, sum(a.quantity) as qty, max(a.age_days) as max_age
      from public.inventory_aging(p_org) a
     where a.age_days > 90
     group by a.product_id
  ), conc as (
    select * from public.concentration(p_org, 180)
  ), recv as (
    select * from public.receivables(p_org)
  ), margin as (
    select * from public.product_margin(p_org, current_date - 89)
  ), kpi_last as (
    select distinct on (k.id) k.id, k.code, k.name, k.unit, k.direction, k.target, v.value, v.period_end, v.basis
      from public.kpis k join public.kpi_values v on v.kpi_id = k.id
     where k.organization_id = p_org and k.archived_at is null and k.target is not null
     order by k.id, v.period_start desc
  ), s as (
    -- 1. shortage: stock at or below the reorder point
    select 'shortage:' || st.id as signal_key, 'risk' as kind, 15::smallint as principle,
           (case when st.on_hand <= 0 then 4 else 3 end)::smallint as severity,
           'Sắp thiếu hàng: ' || st.name as title,
           format('Tồn kho %s %s, bằng hoặc dưới điểm đặt hàng lại %s %s.', app.fmt_num(st.on_hand), st.unit,
                  app.fmt_num(st.reorder_point), st.unit) as detail,
           null::numeric as amount, 'actual' as basis, st.resource_id,
           jsonb_build_object('rule', 'shortage', 'product_id', st.id, 'product_code', st.code,
                              'on_hand', st.on_hand, 'reorder_point', st.reorder_point) as data_ref
      from stock st
     where st.reorder_point > 0 and st.on_hand <= st.reorder_point
    union all
    -- 2. capital held in stock older than 90 days
    select 'slow_stock:' || st.id, 'unused_resource', 16::smallint,
           (case when ag.max_age > 180 then 4 else 3 end)::smallint,
           'Vốn nằm trong hàng tồn lâu: ' || st.name,
           format('%s %s đã tồn trên 90 ngày (lâu nhất %s ngày), giá trị %s ₫ theo giá vốn bình quân.',
                  app.fmt_num(ag.qty), st.unit, ag.max_age, app.fmt_num(ag.value)),
           ag.value, 'actual', st.resource_id,
           jsonb_build_object('rule', 'slow_stock', 'product_id', st.id, 'product_code', st.code,
                              'quantity_over_90_days', ag.qty, 'value', ag.value, 'max_age_days', ag.max_age)
      from aged ag join stock st on st.id = ag.product_id
     where ag.value > 0
    union all
    -- 3. supplier concentration within a material product group
    select 'supplier_concentration:' || c.party_id || ':' || md5(c.scope), 'concentration', 13::smallint,
           (case when c.share >= 0.85 then 4 else 3 end)::smallint,
           format('Phụ thuộc nhà cung cấp: %s chiếm %s%% giá trị nhập nhóm %s', c.name, round(c.share * 100), c.scope),
           format('Trong 180 ngày, %s ₫ trên tổng %s ₫ nhập nhóm "%s" đến từ %s. Nhóm này chiếm %s%% tổng giá trị nhập.',
                  app.fmt_num(c.amount), app.fmt_num(c.scope_total), c.scope, c.name, round(c.scope_share_of_total * 100)),
           c.amount, 'actual', c.resource_id,
           jsonb_build_object('rule', 'supplier_concentration', 'supplier_id', c.party_id, 'category', c.scope,
                              'amount', c.amount, 'category_total', c.scope_total, 'share', c.share, 'days', 180)
      from conc c
     where c.kind = 'supplier' and c.share >= 0.7 and c.scope_share_of_total >= 0.2
    union all
    -- 4. customer concentration
    select 'customer_concentration:' || c.party_id, 'concentration', 13::smallint,
           (case when c.share >= 0.5 then 4 else 3 end)::smallint,
           format('Tập trung doanh thu: %s chiếm %s%% doanh thu', c.name, round(c.share * 100)),
           format('Trong 180 ngày, %s ₫ trên tổng doanh thu %s ₫ đến từ %s.', app.fmt_num(c.amount), app.fmt_num(c.scope_total), c.name),
           c.amount, 'actual', c.resource_id,
           jsonb_build_object('rule', 'customer_concentration', 'customer_id', c.party_id, 'amount', c.amount,
                              'total', c.scope_total, 'share', c.share, 'days', 180)
      from conc c
     where c.kind = 'customer' and c.share >= 0.3
    union all
    -- 5. receivables overdue more than 30 days
    select 'overdue_receivable:' || r.customer_id, 'risk', 16::smallint,
           (case when r.max_days_overdue > 60 then 4 else 3 end)::smallint,
           format('Công nợ quá hạn: %s', r.name),
           format('%s ₫ đã quá hạn, lâu nhất %s ngày (điều khoản %s ngày). Tổng còn phải thu %s ₫.',
                  app.fmt_num(r.overdue_1_30 + r.overdue_31_60 + r.overdue_61_90 + r.overdue_90_plus),
                  r.max_days_overdue, r.credit_terms_days, app.fmt_num(r.outstanding)),
           r.overdue_1_30 + r.overdue_31_60 + r.overdue_61_90 + r.overdue_90_plus, 'actual',
           (select resource_id from public.customers where id = r.customer_id),
           jsonb_build_object('rule', 'overdue_receivable', 'customer_id', r.customer_id, 'outstanding', r.outstanding,
                              'overdue', r.overdue_1_30 + r.overdue_31_60 + r.overdue_61_90 + r.overdue_90_plus,
                              'max_days_overdue', r.max_days_overdue)
      from recv r
     where r.max_days_overdue > 30
    union all
    -- 6. products sold below cost in the last 90 days
    select 'negative_margin:' || m.product_id, 'risk', 15::smallint, 3::smallint,
           'Bán dưới giá vốn: ' || m.name,
           format('90 ngày qua: doanh thu %s ₫, giá vốn %s ₫, lỗ gộp %s ₫.', app.fmt_num(m.revenue), app.fmt_num(m.cost), app.fmt_num(-m.margin)),
           -m.margin, 'actual', null::uuid,
           jsonb_build_object('rule', 'negative_margin', 'product_id', m.product_id, 'revenue', m.revenue, 'cost', m.cost, 'days', 90)
      from margin m
     where m.margin < 0
    union all
    -- 7. severe bottlenecks not yet in the evidence chain
    select 'bottleneck:' || b.id, 'bottleneck', 17::smallint, b.severity,
           'Điểm nghẽn: ' || b.title,
           concat_ws(' ', b.description,
                     case when b.queue_size is not null then format('Hàng chờ: %s.', app.fmt_num(b.queue_size)) end,
                     case when b.avg_delay_days is not null then format('Chậm trung bình %s ngày.', b.avg_delay_days) end),
           b.impact_amount, coalesce(b.impact_basis, b.measurement_basis), b.resource_id,
           jsonb_build_object('rule', 'bottleneck', 'bottleneck_id', b.id, 'bottleneck_code', b.code,
                              'queue_size', b.queue_size, 'avg_delay_days', b.avg_delay_days,
                              'measured_at', b.measured_at, 'measurement_basis', b.measurement_basis)
      from public.bottlenecks b
     where b.organization_id = p_org and b.archived_at is null and b.status <> 'resolved'
       and b.severity >= 4 and b.finding_id is null
    union all
    -- 8. KPI more than 10% off target in its latest period
    select 'kpi_off_target:' || k.id, 'gap', 14::smallint, 3::smallint,
           format('Chỉ số chưa đạt: %s', k.name),
           format('Kỳ gần nhất (đến %s): %s %s so với mục tiêu %s %s.', to_char(k.period_end, 'DD/MM/YYYY'),
                  trim(to_char(k.value, 'FM999G999G990D0')), k.unit, trim(to_char(k.target, 'FM999G999G990D0')), k.unit),
           null::numeric, k.basis, null::uuid,
           jsonb_build_object('rule', 'kpi_off_target', 'kpi_id', k.id, 'value', k.value, 'target', k.target, 'period_end', k.period_end)
      from kpi_last k
     where k.target <> 0
       and ((k.direction = 'higher_better' and k.value < k.target * 0.9)
         or (k.direction = 'lower_better' and k.value > k.target * 1.1))
  )
  select s.signal_key, s.kind, s.principle, s.severity, s.title, s.detail, s.amount, s.basis, s.resource_id,
         s.data_ref || jsonb_build_object('signal_key', s.signal_key, 'as_of', current_date),
         (select fe.finding_id
            from public.evidence e
            join public.finding_evidence fe on fe.evidence_id = e.id
            join public.findings f on f.id = fe.finding_id
           where e.organization_id = p_org and e.data_ref->>'signal_key' = s.signal_key
             and e.archived_at is null and f.archived_at is null
           order by f.created_at desc limit 1)
    from s
   order by s.severity desc, s.principle, s.title
$$;

-- Turn a signal into evidence + a draft finding (hypothesis) in one step.
create or replace function public.create_finding_from_signal(p_org uuid, p_signal_key text)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  s record;
  v_ev uuid;
  v_f uuid;
begin
  if not app.can_write(p_org) then
    raise exception 'Bạn không có quyền ghi nhận phát hiện.' using errcode = '42501';
  end if;
  select * into s from public.economic_signals(p_org) x where x.signal_key = p_signal_key;
  if not found then
    raise exception 'Tín hiệu này không còn xuất hiện trong dữ liệu hiện tại.' using errcode = 'P0001';
  end if;
  if s.finding_id is not null then
    return s.finding_id;
  end if;

  insert into public.evidence (organization_id, title, description, source_type, source_description, data_ref,
                               collected_at, basis, data_origin, created_by)
  values (p_org, left('Số liệu hệ thống: ' || s.title, 300), s.detail, 'data_record',
          'Tính tự động từ dữ liệu mua hàng, bán hàng, kho và chỉ số đã lưu trong hệ thống ngày '
            || to_char(current_date, 'DD/MM/YYYY') || ' (quy tắc: ' || (s.data_ref->>'rule') || ').',
          s.data_ref, current_date, s.basis, 'system', auth.uid())
  returning id into v_ev;

  insert into public.findings (organization_id, title, description, kind, principle, assertion_type, severity,
                               impact_amount, impact_basis, data_origin, created_by)
  values (p_org, left(s.title, 300), s.detail, s.kind, s.principle, 'hypothesis', s.severity,
          s.amount, case when s.amount is not null then s.basis end, 'system', auth.uid())
  returning id into v_f;

  insert into public.finding_evidence (organization_id, finding_id, evidence_id, relevance_note)
  values (p_org, v_f, v_ev, 'Số liệu tạo ra phát hiện này.');

  if s.resource_id is not null then
    insert into public.finding_resources (organization_id, finding_id, resource_id) values (p_org, v_f, s.resource_id);
    insert into public.evidence_resources (organization_id, evidence_id, resource_id) values (p_org, v_ev, s.resource_id);
  end if;

  if p_signal_key like 'bottleneck:%' then
    update public.bottlenecks set finding_id = v_f
     where organization_id = p_org and id = (s.data_ref->>'bottleneck_id')::uuid;
  end if;
  return v_f;
end $$;

-- ---------------------------------------------------------------------
-- Dashboard: Phase 1 summary + live economic tiles and alerts
-- ---------------------------------------------------------------------
alter function public.dashboard_summary(uuid) set schema app;
alter function app.dashboard_summary(uuid) rename to dashboard_summary_core;

create or replace function public.dashboard_summary(p_org uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v jsonb := app.dashboard_summary_core(p_org);
  v_wc jsonb := public.working_capital(p_org);
  v_has_stock boolean;
  v_imbalance integer;
  v_alerts jsonb;
begin
  v_has_stock := exists (select 1 from public.inventory_movements where organization_id = p_org and basis = 'actual');
  select count(distinct split_part(signal_key, ':', 2)) into v_imbalance
    from public.economic_signals(p_org) where signal_key like 'shortage:%' or signal_key like 'slow_stock:%';

  select coalesce(jsonb_agg(jsonb_build_object('type', 'signal_' || split_part(x.signal_key, ':', 1), 'severity', x.severity,
                                               'ref_id', x.signal_key, 'ref_type', 'signal', 'subject', x.title,
                                               'n', coalesce(x.amount, 0), 'finding_id', x.finding_id)), '[]'::jsonb)
    into v_alerts
    from (select * from public.economic_signals(p_org)
           where split_part(signal_key, ':', 1) in ('supplier_concentration','customer_concentration','overdue_receivable','shortage')
           order by severity desc, title limit 6) x;

  v := jsonb_set(v, '{totals,inventory_imbalance}', case when v_has_stock then to_jsonb(v_imbalance) else 'null'::jsonb end);
  v := jsonb_set(v, '{totals,outstanding_receivables}', coalesce(v_wc->'receivables', 'null'::jsonb));
  v := jsonb_set(v, '{alerts}', v_alerts || coalesce(v->'alerts', '[]'::jsonb));
  return v || jsonb_build_object('economics', v_wc);
end $$;

grant execute on function public.inventory_aging, public.working_capital, public.monthly_flows, public.product_margin,
  public.customer_margin, public.receivables, public.purchase_prices, public.concentration, public.economic_signals,
  public.create_finding_from_signal, public.dashboard_summary, app.dashboard_summary_core to authenticated;
revoke execute on function public.inventory_aging, public.working_capital, public.monthly_flows, public.product_margin,
  public.customer_margin, public.receivables, public.purchase_prices, public.concentration, public.economic_signals,
  public.create_finding_from_signal, public.dashboard_summary from anon, public;
