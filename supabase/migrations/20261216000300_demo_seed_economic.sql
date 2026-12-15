-- =====================================================================
-- Phase 2 · Migration 3: demo data for the economic modules
-- Extends the fictional demo company (only in is_demo organizations,
-- every row data_origin = 'seed'). Six months of purchases and sales are
-- generated with a fixed random seed so the demo looks the same each time.
-- Names of companies and people are fictional.
-- =====================================================================

alter function app.seed_demo(uuid) rename to seed_demo_core;

create or replace function app.seed_demo_economic(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o uuid := p_org;
  v_start date := current_date - 182;
  v_kd uuid; v_mh uuid;
  v_wh_da uuid; v_wh_td uuid;
  i integer; k integer; dt date; dow integer; wk integer;
  v_txn uuid; v_lines integer; v_cust record; v_r numeric; v_p record;
  v_delay integer; v_due date; v_settle date; v_sup uuid; v_qty numeric; v_avail numeric;
  m date;
begin
  if not exists (select 1 from public.organizations where id = o and is_demo) then
    raise exception 'seed_demo only runs on demo organizations';
  end if;
  perform set_config('app.seeding', 'on', true);
  perform setseed(0.42);

  v_kd := app.demo_ref(o, 'departments', 'code', 'KD');
  v_mh := app.demo_ref(o, 'departments', 'code', 'MH');

  -- Warehouses ---------------------------------------------------------
  insert into public.warehouses (organization_id, name, location, department_id, resource_id, data_origin) values
    (o, 'Kho Dĩ An', 'KCN Sóng Thần, Dĩ An (địa chỉ mẫu)', app.demo_ref(o,'departments','code','KV'),
        app.demo_ref(o,'resources','name','Kho Dĩ An (1.200 m²)'), 'seed'),
    (o, 'Bãi tập kết thép Thủ Đức (mẫu)', 'TP. Thủ Đức (địa chỉ mẫu)', app.demo_ref(o,'departments','code','KV'), null, 'seed');
  v_wh_da := app.demo_ref(o, 'warehouses', 'name', 'Kho Dĩ An');
  v_wh_td := app.demo_ref(o, 'warehouses', 'name', 'Bãi tập kết thép Thủ Đức (mẫu)');

  -- Suppliers ----------------------------------------------------------
  insert into public.suppliers (organization_id, name, category, payment_terms_days, contact_name, resource_id, notes, data_origin)
  select o, x.n, x.cat, x.terms, x.contact,
         case when x.res is null then null else app.demo_ref(o,'resources','name',x.res) end, x.note, 'seed'
    from (values
      ('Nhà máy Xi măng Hòa Phong (mẫu)', 'Xi măng', 30, 'Phòng kinh doanh nhà máy', 'Nhà máy Xi măng Hòa Phong (mẫu)', 'Nhà cung cấp xi măng chính.'),
      ('Công ty Xi măng Lộc Sơn (mẫu)', 'Xi măng', 15, 'Đại lý khu vực', null, 'Nhà cung cấp xi măng thứ hai, đang mua thử.'),
      ('Công ty Thép Nam Việt (mẫu)', 'Thép', 30, 'Phòng bán hàng', 'Công ty Thép Nam Việt (mẫu)', null),
      ('Gạch ốp lát Đông Phú (mẫu)', 'Gạch ốp lát', 45, 'Nhà phân phối cấp 1', 'Gạch ốp lát Đông Phú (mẫu)', null),
      ('Công ty Sơn Phương Nam (mẫu)', 'Sơn', 30, 'Đại diện vùng', null, null),
      ('Công ty Ống nhựa Hưng Gia (mẫu)', 'Ống nước', 30, 'Đại diện vùng', null, null)
    ) as x(n, cat, terms, contact, res, note);

  -- Customers ----------------------------------------------------------
  insert into public.customers (organization_id, name, segment, credit_terms_days, credit_limit, resource_id, notes, data_origin)
  select o, x.n, x.seg, x.terms, x.lim,
         case when x.res is null then null else app.demo_ref(o,'resources','name',x.res) end, x.note, 'seed'
    from (values
      ('Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'contractor', 30, 2500000000, 'Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'Khách hàng lớn nhất; thường thanh toán chậm.'),
      ('Chuỗi cửa hàng VLXD Phú Lợi (mẫu)', 'retailer', 15, 800000000, 'Chuỗi cửa hàng VLXD Phú Lợi (mẫu)', null),
      ('Công ty CP Xây dựng Minh Phát (mẫu)', 'contractor', 30, 1000000000, null, null),
      ('Cửa hàng VLXD Hai Lúa (mẫu)', 'retailer', 7, 300000000, null, null),
      ('Nhà thầu Lê Gia (mẫu)', 'contractor', 30, 600000000, null, null),
      ('Công ty Địa ốc Sao Mai (mẫu)', 'developer', 45, 1500000000, null, null),
      ('Khách lẻ tại kho (mẫu)', 'individual', 0, null, null, 'Khách mua lẻ, trả tiền ngay.')
    ) as x(n, seg, terms, lim, res, note);

  -- Products -----------------------------------------------------------
  insert into public.products (organization_id, sku, name, category, unit, standard_cost, list_price, reorder_point,
                               lead_time_days, resource_id, data_origin)
  select o, x.sku, x.n, x.cat, x.unit, x.cost, x.price, x.rop, x.lt,
         case when x.res is null then null else app.demo_ref(o,'resources','name',x.res) end, 'seed'
    from (values
      ('XM-PCB40', 'Xi măng PCB40 bao 50kg', 'Xi măng', 'bao', 78000, 92000, 400, 5, null),
      ('XM-PCB30', 'Xi măng PCB30 bao 50kg', 'Xi măng', 'bao', 72000, 85000, 250, 5, null),
      ('TH-D10', 'Thép thanh vằn D10 (11,7m)', 'Thép', 'cây', 98000, 112000, 300, 7, 'Tồn kho thép xây dựng'),
      ('TH-D16', 'Thép thanh vằn D16 (11,7m)', 'Thép', 'cây', 252000, 285000, 150, 7, 'Tồn kho thép xây dựng'),
      ('TH-CUON6', 'Thép cuộn D6', 'Thép', 'kg', 15500, 17800, 2000, 7, 'Tồn kho thép xây dựng'),
      ('GA-6060', 'Gạch ốp lát 60x60 men bóng', 'Gạch ốp lát', 'thùng', 165000, 205000, 80, 10, null),
      ('GA-3030N', 'Gạch lát nền 30x30 chống trơn', 'Gạch ốp lát', 'thùng', 98000, 125000, 60, 10, null),
      ('GA-4040C', 'Gạch 40x40 mẫu cũ (ngừng sản xuất)', 'Gạch ốp lát', 'thùng', 110000, 120000, 0, null, 'Tồn kho gạch ốp lát mẫu cũ'),
      ('SO-NT18', 'Sơn nội thất 18L', 'Sơn', 'thùng', 1150000, 1420000, 15, 7, null),
      ('ON-PVC90', 'Ống PVC D90', 'Ống nước', 'cây', 118000, 145000, 50, 5, null)
    ) as x(sku, n, cat, unit, cost, price, rop, lt, res);

  -- simulation plan: weekly demand, chance a sale includes the product
  drop table if exists pg_temp.demo_plan;
  create temp table demo_plan on commit drop as
  select p.id, p.sku, p.list_price, p.standard_cost,
         case when p.category = 'Thép' then v_wh_td else v_wh_da end as wh,
         x.weekly, x.prob, x.step
    from public.products p
    join (values ('XM-PCB40', 830, 0.70, 1), ('XM-PCB30', 262, 0.40, 1), ('TH-D10', 255, 0.45, 1), ('TH-D16', 128, 0.35, 1),
                 ('TH-CUON6', 2050, 0.30, 10), ('GA-6060', 50, 0.25, 1), ('GA-3030N', 45, 0.20, 1), ('GA-4040C', 0.8, 0.02, 1),
                 ('SO-NT18', 6, 0.15, 1), ('ON-PVC90', 32, 0.20, 1)) as x(sku, weekly, prob, step)
      on x.sku = p.sku
   where p.organization_id = o;

  drop table if exists pg_temp.demo_cust;
  create temp table demo_cust on commit drop as
  select c.id, c.name, c.credit_terms_days as terms, x.lo, x.hi, x.cum, x.disc
    from public.customers c
    join (values ('Nhà thầu Xây dựng Tân Thịnh (mẫu)', 50, 85, 0.42, 0.97),
                 ('Chuỗi cửa hàng VLXD Phú Lợi (mẫu)', 12, 18, 0.57, 1.0),
                 ('Công ty CP Xây dựng Minh Phát (mẫu)', 28, 42, 0.70, 0.99),
                 ('Cửa hàng VLXD Hai Lúa (mẫu)', 0, 8, 0.79, 1.0),
                 ('Nhà thầu Lê Gia (mẫu)', 25, 45, 0.88, 1.0),
                 ('Công ty Địa ốc Sao Mai (mẫu)', 40, 60, 0.95, 0.98),
                 ('Khách lẻ tại kho (mẫu)', 0, 0, 1.0, 1.0)) as x(n, lo, hi, cum, disc)
      on x.n = c.name
   where c.organization_id = o;

  -- opening balances
  insert into public.inventory_movements (organization_id, product_id, warehouse_id, movement_date, quantity, unit_cost,
                                          reason, notes, data_origin)
  select o, p.id, p.wh, case when p.sku = 'GA-4040C' then current_date - 430 else v_start - 1 end, x.q, p.standard_cost,
         'opening', 'Số dư đầu kỳ theo kiểm kê', 'seed'
    from pg_temp.demo_plan p
    join (values ('XM-PCB40', 1200), ('XM-PCB30', 350), ('TH-D10', 600), ('TH-D16', 300), ('TH-CUON6', 6000),
                 ('GA-6060', 220), ('GA-3030N', 90), ('GA-4040C', 420), ('SO-NT18', 60), ('ON-PVC90', 200)) as x(sku, q)
      on x.sku = p.sku;

  -- daily simulation ---------------------------------------------------
  for i in 0..181 loop
    dt := v_start + i;
    dow := extract(isodow from dt)::int;
    wk := i / 7;

    -- purchases
    if dow = 1 then
      v_sup := app.demo_ref(o, 'suppliers', 'name', case when wk % 4 = 3 then 'Công ty Xi măng Lộc Sơn (mẫu)' else 'Nhà máy Xi măng Hòa Phong (mẫu)' end);
      perform app.demo_purchase(o, v_sup, dt, v_mh,
        case when wk % 4 = 3 then array['XM-PCB40'] else array['XM-PCB40','XM-PCB30'] end,
        case when wk % 4 = 3 then array[950] else array[760, 250] end,
        1 + 0.0018 * wk);
    elsif dow = 3 and wk % 2 = 0 then
      perform app.demo_purchase(o, app.demo_ref(o,'suppliers','name','Công ty Thép Nam Việt (mẫu)'), dt, v_mh,
        array['TH-D10','TH-D16','TH-CUON6'], array[520, 260, 3900], (1 + 0.03 * sin(wk / 4.0))::numeric);
    elsif dow = 4 and wk % 3 = 0 then
      perform app.demo_purchase(o, app.demo_ref(o,'suppliers','name','Gạch ốp lát Đông Phú (mẫu)'), dt, v_mh,
        array['GA-6060','GA-3030N'], array[160, 110], 1);
    elsif dow = 2 and wk % 4 = 1 then
      perform app.demo_purchase(o, app.demo_ref(o,'suppliers','name','Công ty Sơn Phương Nam (mẫu)'), dt, v_mh,
        array['SO-NT18'], array[30], 1);
    elsif dow = 5 and wk % 3 = 1 then
      perform app.demo_purchase(o, app.demo_ref(o,'suppliers','name','Công ty Ống nhựa Hưng Gia (mẫu)'), dt, v_mh,
        array['ON-PVC90'], array[120], 1);
    end if;

    -- sales: two orders a day, Monday to Saturday
    if dow between 1 and 6 then
      for k in 1..2 loop
        v_r := random()::numeric;
        select * into v_cust from pg_temp.demo_cust where cum >= v_r order by cum limit 1;
        v_due := dt + v_cust.terms;
        v_delay := v_cust.lo + floor(random() * (v_cust.hi - v_cust.lo + 1))::int;
        v_settle := case when dt + v_delay < current_date then dt + v_delay end;
        insert into public.transactions (organization_id, txn_type, customer_id, department_id, document_date, due_date,
                                         settled_date, status, basis, external_ref, data_origin, created_at)
        values (o, 'sale', v_cust.id, v_kd, dt, v_due, v_settle, 'confirmed', 'actual',
                'HĐ-' || to_char(dt, 'YYMMDD') || '-' || k, 'seed', dt::timestamptz)
        returning id into v_txn;
        v_lines := 0;
        for v_p in select * from pg_temp.demo_plan order by sku loop
          if random() < v_p.prob then
            v_qty := greatest(v_p.step, round(v_p.weekly / (12 * v_p.prob) * (0.6 + 0.8 * random()::numeric) / v_p.step) * v_p.step);
            -- never sell more than is on hand in the demo books
            select coalesce(sum(quantity), 0) into v_avail from public.inventory_movements
             where organization_id = o and product_id = v_p.id and warehouse_id = v_p.wh;
            v_qty := least(v_qty, floor(v_avail / v_p.step) * v_p.step);
            if v_qty > 0 then
              insert into public.transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price)
              values (o, v_txn, v_p.id, v_p.wh, v_qty,
                      round(v_p.list_price * (0.94 + 0.06 * random()::numeric) * v_cust.disc, -2));
              v_lines := v_lines + 1;
            end if;
          end if;
        end loop;
        if v_lines = 0 then
          delete from public.transactions where id = v_txn;
        end if;
      end loop;
    end if;
  end loop;

  -- estimates and forecasts, kept apart from actual figures
  insert into public.transactions (organization_id, txn_type, customer_id, department_id, document_date, due_date,
                                   status, basis, notes, data_origin)
  values (o, 'sale', app.demo_ref(o,'customers','name','Công ty Địa ốc Sao Mai (mẫu)'), v_kd, current_date + 20, current_date + 65,
          'draft', 'forecast', 'Đơn dự kiến theo kế hoạch dự án của khách, chưa ký hợp đồng.', 'seed')
  returning id into v_txn;
  insert into public.transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price)
  select o, v_txn, id, wh, q, round(list_price * 0.96, -2)
    from pg_temp.demo_plan join (values ('XM-PCB40', 2000), ('TH-D16', 400)) x(s, q) on x.s = sku;

  insert into public.transactions (organization_id, txn_type, supplier_id, department_id, document_date, due_date,
                                   status, basis, notes, data_origin)
  values (o, 'purchase', app.demo_ref(o,'suppliers','name','Công ty Thép Nam Việt (mẫu)'), v_mh, current_date + 10, current_date + 40,
          'draft', 'estimate', 'Báo giá thép tháng tới, giá ước tính theo báo giá miệng.', 'seed')
  returning id into v_txn;
  insert into public.transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price)
  select o, v_txn, id, wh, q, round(standard_cost * 1.04, -2)
    from pg_temp.demo_plan join (values ('TH-D10', 600), ('TH-D16', 300)) x(s, q) on x.s = sku;

  -- Financial records --------------------------------------------------
  m := (date_trunc('month', current_date) - interval '1 day')::date;
  insert into public.financial_records (organization_id, metric, period_start, period_end, amount, basis, notes, data_origin)
  values (o, 'cash', m, m, 1250000000, 'actual', 'Số dư tiền gửi theo sao kê ngân hàng ngày cuối tháng.', 'seed');
  insert into public.financial_records (organization_id, metric, period_start, period_end, amount, basis, notes, data_origin)
  select o, 'operating_expense', d::date, (d + interval '1 month - 1 day')::date, 185000000 + g.n * 5000000, 'estimate',
         'Ước tính của kế toán, chưa đối chiếu đủ chứng từ.', 'seed'
    from generate_series(1, 6) g(n),
         lateral (select date_trunc('month', current_date) - make_interval(months => 7 - g.n) as d) x;

  -- Processes, steps, RACI ---------------------------------------------
  insert into public.processes (organization_id, name, description, department_id, owner_employee_id, resource_id,
                                criticality, target_cycle_days, data_origin)
  select o, x.n, x.dsc, app.demo_ref(o,'departments','code',x.dep), app.demo_ref(o,'employees','full_name',x.own),
         case when x.res is null then null else app.demo_ref(o,'resources','name',x.res) end, x.crit, x.cyc, 'seed'
    from (values
      ('Bán hàng: nhận đơn đến giao hàng', 'Từ khi nhận đơn qua Zalo hoặc điện thoại đến khi giao hàng và ghi công nợ.', 'KD', 'Lê Quốc Bảo', 'Quy trình duyệt giá và chiết khấu', 5, 2),
      ('Mua hàng: đặt hàng nhà máy', 'Lập nhu cầu, đặt hàng, nhận hàng và thanh toán nhà cung cấp.', 'MH', 'Đặng Văn Hùng', null, 4, 7),
      ('Thu hồi công nợ', 'Đối chiếu, nhắc nợ và thu tiền khách hàng.', 'KT', 'Đỗ Thị Lan', 'Quy trình đối chiếu công nợ cuối tháng', 5, 30)
    ) as x(n, dsc, dep, own, res, crit, cyc);

  insert into public.process_steps (organization_id, process_id, seq, name, expected_output, department_id, sla_days)
  select o, app.demo_ref(o,'processes','name',x.p), x.s, x.n, x.out, app.demo_ref(o,'departments','code',x.dep), x.sla
    from (values
      ('Bán hàng: nhận đơn đến giao hàng', 1, 'Nhận đơn hàng (Zalo, điện thoại)', 'Đơn hàng ghi vào sổ bán hàng', 'KD', 0.5),
      ('Bán hàng: nhận đơn đến giao hàng', 2, 'Duyệt giá và chiết khấu', 'Giá bán được duyệt', 'BGD', 0.5),
      ('Bán hàng: nhận đơn đến giao hàng', 3, 'Xuất kho và giao hàng', 'Phiếu xuất kho, biên bản giao hàng', 'KV', 1),
      ('Bán hàng: nhận đơn đến giao hàng', 4, 'Xuất hóa đơn và ghi công nợ', 'Hóa đơn, công nợ cập nhật', 'KT', 1),
      ('Mua hàng: đặt hàng nhà máy', 1, 'Lập nhu cầu nhập hàng', 'Danh sách hàng cần nhập', 'KV', 1),
      ('Mua hàng: đặt hàng nhà máy', 2, 'Đặt hàng nhà máy', 'Đơn đặt hàng', 'MH', 1),
      ('Mua hàng: đặt hàng nhà máy', 3, 'Nhận hàng và kiểm đếm', 'Phiếu nhập kho', 'KV', 5),
      ('Mua hàng: đặt hàng nhà máy', 4, 'Thanh toán nhà cung cấp', 'Ủy nhiệm chi', 'KT', 30),
      ('Thu hồi công nợ', 1, 'Đối chiếu công nợ cuối tháng', 'Biên bản đối chiếu', 'KT', 3),
      ('Thu hồi công nợ', 2, 'Gửi nhắc nợ theo mốc', 'Thư nhắc nợ', 'KT', 1),
      ('Thu hồi công nợ', 3, 'Thu tiền và ghi nhận', 'Phiếu thu, công nợ cập nhật', 'KT', 1)
    ) as x(p, s, n, out, dep, sla);

  insert into public.responsibilities (organization_id, process_id, process_step_id, employee_id, raci_role)
  select o, app.demo_ref(o,'processes','name',x.p),
         case when x.s is null then null else
           (select id from public.process_steps where organization_id = o and process_id = app.demo_ref(o,'processes','name',x.p) and seq = x.s) end,
         app.demo_ref(o,'employees','full_name',x.e), x.r
    from (values
      ('Bán hàng: nhận đơn đến giao hàng', null::int, 'Trần Minh Khang', 'A'),
      ('Bán hàng: nhận đơn đến giao hàng', null, 'Lê Quốc Bảo', 'R'),
      ('Bán hàng: nhận đơn đến giao hàng', null, 'Đỗ Thị Lan', 'C'),
      ('Bán hàng: nhận đơn đến giao hàng', null, 'Bùi Văn Lực', 'I'),
      ('Bán hàng: nhận đơn đến giao hàng', 1, 'Phạm Thu Trang', 'R'),
      ('Bán hàng: nhận đơn đến giao hàng', 1, 'Lê Quốc Bảo', 'A'),
      ('Bán hàng: nhận đơn đến giao hàng', 2, 'Trần Minh Khang', 'R'),
      ('Bán hàng: nhận đơn đến giao hàng', 2, 'Trần Minh Khang', 'A'),
      ('Bán hàng: nhận đơn đến giao hàng', 3, 'Ngô Văn Tài', 'R'),
      ('Bán hàng: nhận đơn đến giao hàng', 3, 'Bùi Văn Lực', 'A'),
      ('Bán hàng: nhận đơn đến giao hàng', 4, 'Lý Thị Thanh Hà', 'R'),
      ('Bán hàng: nhận đơn đến giao hàng', 4, 'Đỗ Thị Lan', 'A'),
      ('Mua hàng: đặt hàng nhà máy', null, 'Đặng Văn Hùng', 'A'),
      ('Mua hàng: đặt hàng nhà máy', null, 'Huỳnh Ngọc Mai', 'R'),
      ('Mua hàng: đặt hàng nhà máy', null, 'Bùi Văn Lực', 'C'),
      ('Mua hàng: đặt hàng nhà máy', null, 'Đỗ Thị Lan', 'I'),
      ('Mua hàng: đặt hàng nhà máy', 4, 'Đỗ Thị Lan', 'R'),
      ('Mua hàng: đặt hàng nhà máy', 4, 'Đỗ Thị Lan', 'A'),
      ('Thu hồi công nợ', null, 'Đỗ Thị Lan', 'A'),
      ('Thu hồi công nợ', null, 'Đỗ Thị Lan', 'R'),
      ('Thu hồi công nợ', null, 'Lê Quốc Bảo', 'C'),
      ('Thu hồi công nợ', null, 'Trần Minh Khang', 'I'),
      ('Thu hồi công nợ', 1, 'Đỗ Thị Lan', 'R'),
      ('Thu hồi công nợ', 1, 'Đỗ Thị Lan', 'A'),
      ('Thu hồi công nợ', 2, 'Lý Thị Thanh Hà', 'R'),
      ('Thu hồi công nợ', 2, 'Đỗ Thị Lan', 'A')
    ) as x(p, s, e, r);

  -- KPIs ---------------------------------------------------------------
  insert into public.kpis (organization_id, name, description, unit, direction, target, frequency, owner_employee_id,
                           department_id, process_id, data_origin)
  select o, x.n, x.dsc, x.u, x.dir, x.t, 'monthly', app.demo_ref(o,'employees','full_name',x.own),
         app.demo_ref(o,'departments','code',x.dep), app.demo_ref(o,'processes','name',x.p), 'seed'
    from (values
      ('Số ngày thu tiền bình quân (DSO)', 'Công nợ phải thu cuối tháng chia doanh thu bình quân ngày.', 'ngày', 'lower_better', 40, 'Đỗ Thị Lan', 'KT', 'Thu hồi công nợ'),
      ('Tỷ lệ giao hàng đúng hẹn', 'Số đơn giao đúng ngày hẹn trên tổng số đơn.', '%', 'higher_better', 95, 'Bùi Văn Lực', 'KV', 'Bán hàng: nhận đơn đến giao hàng'),
      ('Thời gian chờ duyệt chiết khấu', 'Số giờ từ khi đề nghị đến khi Giám đốc duyệt.', 'giờ', 'lower_better', 4, 'Trần Minh Khang', 'BGD', 'Bán hàng: nhận đơn đến giao hàng'),
      ('Tỷ lệ đơn hàng ghi sổ trong ngày', 'Đơn nhận qua Zalo được ghi vào sổ bán hàng ngay trong ngày.', '%', 'higher_better', 90, 'Lê Quốc Bảo', 'KD', 'Bán hàng: nhận đơn đến giao hàng')
    ) as x(n, dsc, u, dir, t, own, dep, p);

  insert into public.kpi_values (organization_id, kpi_id, period_start, period_end, value, basis, notes, data_origin)
  select o, app.demo_ref(o,'kpis','name',x.n), ms::date, (ms + interval '1 month - 1 day')::date,
         (x.vals)[g.n], case when x.est_all or (x.est_last and g.n = 6) then 'estimate' else 'actual' end,
         case when x.est_all then 'Ước tính từ ghi chép của phòng kinh doanh.'
              when x.est_last and k = 6 then 'Ước tính, sổ giao hàng tháng này chưa đủ phiếu.' end, 'seed'
    from (values
      ('Số ngày thu tiền bình quân (DSO)', array[44,46,47,49,52,55]::numeric[], false, false),
      ('Tỷ lệ giao hàng đúng hẹn', array[93,92,94,91,90,88]::numeric[], false, true),
      ('Thời gian chờ duyệt chiết khấu', array[18,20,19,22,21,23]::numeric[], true, false),
      ('Tỷ lệ đơn hàng ghi sổ trong ngày', array[70,72,75,74,78,80]::numeric[], false, false)
    ) as x(n, vals, est_all, est_last),
    generate_series(1, 6) g(n),
    lateral (select date_trunc('month', current_date) - make_interval(months => 7 - g.n) as ms) y;

  -- Bottleneck registry ------------------------------------------------
  insert into public.bottlenecks (organization_id, title, description, area, process_id, department_id, resource_id,
                                  owner_employee_id, queue_size, avg_delay_days, impact_amount, impact_basis,
                                  measurement_basis, measured_at, severity, status, finding_id, data_origin)
  select o, x.t, x.dsc, x.area,
         case when x.p is null then null else app.demo_ref(o,'processes','name',x.p) end,
         app.demo_ref(o,'departments','code',x.dep),
         case when x.res is null then null else app.demo_ref(o,'resources','name',x.res) end,
         app.demo_ref(o,'employees','full_name',x.own), x.q, x.delay, x.amt, x.ib, x.mb, current_date - x.age, x.sev, x.st,
         case when x.f is null then null else app.demo_ref(o,'findings','title',x.f) end, 'seed'
    from (values
      ('Chờ Giám đốc duyệt chiết khấu trên 3%', 'Đơn có chiết khấu trên 3% phải chờ Giám đốc duyệt qua điện thoại.', 'approval',
       'Bán hàng: nhận đơn đến giao hàng', 'BGD', 'Quy trình duyệt giá và chiết khấu', 'Trần Minh Khang', 12, 0.9, 45000000, 'estimate', 'estimate', 7, 4, 'open',
       'Duyệt chiết khấu là điểm nghẽn bán hàng'),
      ('Đối chiếu công nợ cuối tháng chỉ một người làm', 'Chỉ kế toán trưởng đối chiếu được; mỗi tháng mất khoảng 5 ngày.', 'people',
       'Thu hồi công nợ', 'KT', 'Kế toán trưởng – Đỗ Thị Lan', 'Đỗ Thị Lan', null, 5, null, null, 'actual', 12, 4, 'open', null),
      ('Xếp hàng xuất kho giờ cao điểm buổi sáng', 'Xe chờ xuất kho từ 7h đến 9h vì chỉ có một cửa xuất.', 'capacity',
       'Bán hàng: nhận đơn đến giao hàng', 'KV', 'Kho Dĩ An (1.200 m²)', 'Bùi Văn Lực', 8, 0.1, null, null, 'estimate', 15, 3, 'monitoring', null),
      ('Đơn hàng Zalo ghi sổ trễ', 'Đơn nhận qua Zalo được ghi vào sổ bán hàng trễ 1–2 ngày.', 'information',
       'Bán hàng: nhận đơn đến giao hàng', 'KD', 'Nhóm Zalo đặt hàng của nhà thầu', 'Lê Quốc Bảo', 25, 1.5, null, null, 'estimate', 20, 3, 'open',
       'Đơn hàng Zalo ghi sổ trễ')
    ) as x(t, dsc, area, p, dep, res, own, q, delay, amt, ib, mb, age, sev, st, f);

  -- Rebalancing on existing recommendations ----------------------------
  update public.recommendations set kind = 'rebalancing',
         from_resource_id = app.demo_ref(o,'resources','name','Tồn kho gạch ốp lát mẫu cũ'),
         to_resource_id = app.demo_ref(o,'resources','name','Hạn mức tín dụng ngân hàng'),
         expected_amount = 46200000, expected_amount_basis = 'estimate'
   where organization_id = o and title = 'Thanh lý gạch mẫu cũ theo lô cho cửa hàng VLXD';
  update public.recommendations set kind = 'rebalancing',
         from_resource_id = app.demo_ref(o,'resources','name','Nhà máy Xi măng Hòa Phong (mẫu)')
   where organization_id = o and title = 'Đưa nhà cung cấp xi măng thứ hai vào danh sách mua';
  update public.recommendations set kind = 'collection'
   where organization_id = o and title like 'Áp dụng nhắc nợ%';

  perform set_config('app.seeding', 'off', true);
end $$;

-- one purchase with its lines; settled after the supplier's terms when that date has passed
create or replace function app.demo_purchase(p_org uuid, p_supplier uuid, p_date date, p_dept uuid,
                                             p_skus text[], p_qty numeric[], p_price_factor numeric)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_terms integer;
  v_txn uuid;
  v_settle date;
begin
  select payment_terms_days into v_terms from public.suppliers where id = p_supplier;
  v_settle := p_date + v_terms + floor(random() * 7)::int - 2;
  if v_settle >= current_date or v_settle < p_date then v_settle := null; end if;
  insert into public.transactions (organization_id, txn_type, supplier_id, department_id, document_date, due_date,
                                   settled_date, status, basis, external_ref, data_origin, created_at)
  values (p_org, 'purchase', p_supplier, p_dept, p_date, p_date + v_terms, v_settle, 'confirmed', 'actual',
          'PN-' || to_char(p_date, 'YYMMDD'), 'seed', p_date::timestamptz)
  returning id into v_txn;
  insert into public.transaction_lines (organization_id, transaction_id, product_id, warehouse_id, quantity, unit_price)
  select p_org, v_txn, p.id, p.wh, q.qty, round(p.standard_cost * p_price_factor, -2)
    from unnest(p_skus, p_qty) as q(sku, qty)
    join pg_temp.demo_plan p on p.sku = q.sku;
  return v_txn;
end $$;

create or replace function app.seed_demo(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.seed_demo_core(p_org);
  perform app.seed_demo_economic(p_org);
end $$;

revoke all on function app.seed_demo(uuid), app.seed_demo_core(uuid), app.seed_demo_economic(uuid),
  app.demo_purchase(uuid, uuid, date, uuid, text[], numeric[], numeric) from public, anon, authenticated;
