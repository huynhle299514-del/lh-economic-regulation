-- =====================================================================
-- Migration 6: demo data generator
-- Demo data lives ONLY in organizations with is_demo = true
-- (PRODUCT_MASTER_SPEC §11 I-5). Every row is tagged data_origin='seed'.
-- The company, people and partners below are fictional.
-- =====================================================================

create or replace function app.demo_ref(p_org uuid, p_table text, p_col text, p_val text) returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid;
begin
  execute format('select id from public.%I where organization_id = $1 and %I = $2 limit 1', p_table, p_col)
    into v using p_org, p_val;
  if v is null then
    raise exception 'demo_ref: % % = % not found', p_table, p_col, p_val;
  end if;
  return v;
end $$;

create or replace function app.seed_demo(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o uuid := p_org;
  d timestamptz := now();
begin
  if not exists (select 1 from public.organizations where id = o and is_demo) then
    raise exception 'seed_demo only runs on demo organizations';
  end if;
  perform set_config('app.seeding', 'on', true);

  update public.organizations set
    industry = 'Phân phối vật liệu xây dựng',
    employee_count_range = '10-49',
    address = 'KCN Sóng Thần, TP. Dĩ An, Bình Dương (địa chỉ mẫu)',
    description = 'Doanh nghiệp mẫu: nhà phân phối xi măng, thép và vật liệu hoàn thiện cho nhà thầu vừa và nhỏ khu vực Đông Nam Bộ. Toàn bộ dữ liệu là dữ liệu mẫu.'
  where id = o;

  -- Departments ------------------------------------------------------
  insert into public.departments (organization_id, code, name, description, data_origin) values
    (o, 'BGD', 'Ban Giám đốc', 'Điều hành chung, phê duyệt giá và hạn mức công nợ.', 'seed'),
    (o, 'KD',  'Phòng Kinh doanh', 'Bán hàng cho nhà thầu và cửa hàng VLXD.', 'seed'),
    (o, 'MH',  'Phòng Mua hàng', 'Đặt hàng nhà máy, theo dõi giá nhập.', 'seed'),
    (o, 'KV',  'Kho vận', 'Kho Dĩ An, đội xe giao hàng.', 'seed'),
    (o, 'KT',  'Kế toán – Tài chính', 'Công nợ, thanh toán, báo cáo thuế.', 'seed'),
    (o, 'HCNS','Hành chính – Nhân sự', 'Tuyển dụng, chấm công, hồ sơ.', 'seed');
  update public.departments set parent_department_id = app.demo_ref(o,'departments','code','BGD')
   where organization_id = o and code <> 'BGD';

  -- Employees --------------------------------------------------------
  insert into public.employees (organization_id, full_name, title, department_id, data_origin)
  select o, x.n, x.t, app.demo_ref(o,'departments','code',x.dep), 'seed'
    from (values
      ('Trần Minh Khang',   'Giám đốc',                         'BGD'),
      ('Nguyễn Thị Hồng Nhung','Phó Giám đốc kinh doanh',      'BGD'),
      ('Lê Quốc Bảo',       'Trưởng phòng Kinh doanh',          'KD'),
      ('Phạm Thu Trang',    'Nhân viên kinh doanh',             'KD'),
      ('Võ Thanh Tùng',     'Nhân viên kinh doanh',             'KD'),
      ('Đặng Văn Hùng',     'Trưởng phòng Mua hàng',            'MH'),
      ('Huỳnh Ngọc Mai',    'Nhân viên mua hàng',               'MH'),
      ('Bùi Văn Lực',       'Thủ kho',                          'KV'),
      ('Ngô Văn Tài',       'Tài xế – giao hàng',               'KV'),
      ('Đỗ Thị Lan',        'Kế toán trưởng',                   'KT'),
      ('Lý Thị Thanh Hà',   'Kế toán công nợ',                  'KT'),
      ('Phan Hoàng Yến',    'Chuyên viên hành chính – nhân sự', 'HCNS')
    ) as x(n, t, dep);

  update public.departments dp set head_employee_id = app.demo_ref(o,'employees','full_name',x.n)
    from (values ('BGD','Trần Minh Khang'),('KD','Lê Quốc Bảo'),('MH','Đặng Văn Hùng'),
                 ('KV','Bùi Văn Lực'),('KT','Đỗ Thị Lan'),('HCNS','Phan Hoàng Yến')) x(c, n)
   where dp.organization_id = o and dp.code = x.c;

  -- Resources --------------------------------------------------------
  insert into public.resources (organization_id, name, category, description, owner_employee_id, department_id,
    status, importance_level, dependency_level, replacement_difficulty, location, data_origin, created_at)
  select o, x.n, x.cat, x.dsc,
         case when x.own is null then null else app.demo_ref(o,'employees','full_name',x.own) end,
         app.demo_ref(o,'departments','code',x.dep), x.st, x.imp, x.dep_l, x.rep, x.loc, 'seed', d - (x.age || ' days')::interval
    from (values
      ('Nhà máy Xi măng Hòa Phong (mẫu)', 'supplier', 'Nhà cung cấp xi măng chính, ~70% sản lượng xi măng nhập.', 'Đặng Văn Hùng', 'MH', 'at_risk', 5, 5, 4, 'Bình Phước', 80),
      ('Công ty Thép Nam Việt (mẫu)', 'supplier', 'Nhà cung cấp thép cuộn và thép thanh.', 'Đặng Văn Hùng', 'MH', 'active', 4, 3, 2, 'Bà Rịa – Vũng Tàu', 80),
      ('Gạch ốp lát Đông Phú (mẫu)', 'supplier', 'Gạch ốp lát và vật liệu hoàn thiện.', 'Huỳnh Ngọc Mai', 'MH', 'active', 2, 2, 2, 'Đồng Nai', 78),
      ('Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'customer', 'Khách hàng lớn nhất, chiếm khoảng 35% doanh thu theo sổ bán hàng.', 'Lê Quốc Bảo', 'KD', 'active', 5, 4, 4, 'TP. Thủ Đức', 75),
      ('Chuỗi cửa hàng VLXD Phú Lợi (mẫu)', 'customer', 'Mua thường xuyên, thanh toán đúng hạn.', 'Phạm Thu Trang', 'KD', 'active', 3, 2, 3, 'Thủ Dầu Một', 75),
      ('Nhóm Zalo đặt hàng của nhà thầu', 'distribution_channel', 'Kênh nhận đơn chính; đơn hàng nằm trong tin nhắn, không có sổ đơn hàng tập trung.', 'Lê Quốc Bảo', 'KD', 'at_risk', 4, 4, 2, 'Zalo (điện thoại của trưởng phòng KD)', 70),
      ('Kế toán trưởng – Đỗ Thị Lan', 'personnel', 'Người duy nhất nắm toàn bộ công nợ và mật khẩu phần mềm kế toán.', 'Trần Minh Khang', 'KT', 'active', 5, 5, 5, null, 70),
      ('Thủ kho – Bùi Văn Lực', 'personnel', 'Nắm vị trí hàng và số tồn thực tế; sổ kho ghi tay.', 'Trần Minh Khang', 'KV', 'active', 4, 4, 4, null, 70),
      ('File Excel theo dõi công nợ khách hàng', 'information_asset', 'Bảng tính công nợ 2019–nay, lưu trên máy kế toán, có nhiều bản sao.', 'Đỗ Thị Lan', 'KT', 'at_risk', 5, 5, 3, 'Máy tính phòng kế toán', 65),
      ('Bảng giá bán theo khách hàng', 'information_asset', 'Bảng giá chiết khấu riêng từng nhà thầu, cập nhật thủ công.', 'Lê Quốc Bảo', 'KD', 'active', 4, 3, 2, 'Google Sheets (chưa kết nối)', 65),
      ('Phần mềm kế toán (cài trên máy chủ văn phòng)', 'infrastructure', 'Hạch toán và xuất hóa đơn; chỉ cài trên một máy.', 'Đỗ Thị Lan', 'KT', 'active', 4, 4, 3, 'Văn phòng Dĩ An', 60),
      ('Kho Dĩ An (1.200 m²)', 'infrastructure', 'Kho chính, thuê theo hợp đồng 5 năm.', 'Bùi Văn Lực', 'KV', 'active', 5, 4, 4, 'KCN Sóng Thần', 60),
      ('Đội xe tải giao hàng (3 xe)', 'equipment', 'Hai xe 2,5 tấn và một xe 5 tấn.', 'Bùi Văn Lực', 'KV', 'active', 3, 3, 2, 'Kho Dĩ An', 60),
      ('Quy trình duyệt giá và chiết khấu', 'process', 'Mọi chiết khấu trên 3% đều chờ Giám đốc duyệt qua điện thoại.', 'Trần Minh Khang', 'BGD', 'at_risk', 4, 4, 2, null, 55),
      ('Quy trình đối chiếu công nợ cuối tháng', 'process', 'Đối chiếu thủ công giữa sổ bán hàng và file công nợ.', 'Đỗ Thị Lan', 'KT', 'active', 4, 3, 2, null, 55),
      ('Tồn kho thép xây dựng', 'inventory', 'Thép thanh D10–D25 tồn tại kho Dĩ An.', 'Bùi Văn Lực', 'KV', 'active', 4, 3, 2, 'Kho Dĩ An', 50),
      ('Tồn kho gạch ốp lát mẫu cũ', 'inventory', 'Các mẫu gạch ngừng sản xuất còn tồn.', 'Bùi Văn Lực', 'KV', 'inactive', 2, 1, 1, 'Kho Dĩ An – dãy C', 50),
      ('Hạn mức tín dụng ngân hàng', 'cash', 'Hạn mức vốn lưu động phục vụ nhập hàng.', 'Đỗ Thị Lan', 'KT', 'active', 5, 4, 4, null, 45),
      ('Thương hiệu và danh sách khách hàng', 'intellectual_property', 'Danh sách ~180 nhà thầu và cửa hàng, quan hệ lâu năm.', 'Nguyễn Thị Hồng Nhung', 'BGD', 'active', 4, 3, 4, null, 45)
    ) as x(n, cat, dsc, own, dep, st, imp, dep_l, rep, loc, age);

  update public.employees set resource_id = app.demo_ref(o,'resources','name','Kế toán trưởng – Đỗ Thị Lan')
   where organization_id = o and full_name = 'Đỗ Thị Lan';
  update public.employees set resource_id = app.demo_ref(o,'resources','name','Thủ kho – Bùi Văn Lực')
   where organization_id = o and full_name = 'Bùi Văn Lực';

  -- Dependencies (from depends on to) --------------------------------
  insert into public.resource_dependencies (organization_id, from_resource_id, to_resource_id, dependency_type, strength, is_single_point, description, data_origin)
  select o, app.demo_ref(o,'resources','name',x.a), app.demo_ref(o,'resources','name',x.b), x.t, x.s, x.sp, x.dsc, 'seed'
    from (values
      ('Tồn kho thép xây dựng', 'Công ty Thép Nam Việt (mẫu)', 'supplies', 3, false, 'Có thể thay bằng 2 nhà máy khác trong vùng.'),
      ('Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'Nhà máy Xi măng Hòa Phong (mẫu)', 'supplies', 5, true, 'Hợp đồng với Tân Thịnh yêu cầu đúng mác xi măng của Hòa Phong.'),
      ('Kho Dĩ An (1.200 m²)', 'Thủ kho – Bùi Văn Lực', 'knows', 4, true, 'Không có sơ đồ vị trí hàng; chỉ thủ kho biết.'),
      ('Tồn kho thép xây dựng', 'Kho Dĩ An (1.200 m²)', 'stores', 4, false, null),
      ('Tồn kho gạch ốp lát mẫu cũ', 'Kho Dĩ An (1.200 m²)', 'stores', 2, false, null),
      ('File Excel theo dõi công nợ khách hàng', 'Kế toán trưởng – Đỗ Thị Lan', 'knows', 5, true, 'Chỉ kế toán trưởng hiểu cấu trúc file và công thức.'),
      ('Phần mềm kế toán (cài trên máy chủ văn phòng)', 'Kế toán trưởng – Đỗ Thị Lan', 'operates', 5, true, 'Chỉ một tài khoản quản trị.'),
      ('Quy trình đối chiếu công nợ cuối tháng', 'File Excel theo dõi công nợ khách hàng', 'hosts', 4, false, null),
      ('Quy trình đối chiếu công nợ cuối tháng', 'Phần mềm kế toán (cài trên máy chủ văn phòng)', 'hosts', 4, false, null),
      ('Nhóm Zalo đặt hàng của nhà thầu', 'Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'sells_through', 4, false, null),
      ('Chuỗi cửa hàng VLXD Phú Lợi (mẫu)', 'Đội xe tải giao hàng (3 xe)', 'operates', 3, false, null),
      ('Nhà thầu Xây dựng Tân Thịnh (mẫu)', 'Quy trình duyệt giá và chiết khấu', 'approves', 4, false, 'Mọi đơn của Tân Thịnh đều có chiết khấu > 3%.'),
      ('Quy trình duyệt giá và chiết khấu', 'Bảng giá bán theo khách hàng', 'hosts', 3, false, null),
      ('Nhà máy Xi măng Hòa Phong (mẫu)', 'Hạn mức tín dụng ngân hàng', 'finances', 4, false, 'Nhà máy yêu cầu thanh toán trước 50%.'),
      ('Thương hiệu và danh sách khách hàng', 'Nhóm Zalo đặt hàng của nhà thầu', 'hosts', 3, false, null)
    ) as x(a, b, t, s, sp, dsc);

  -- Documents (references only; no files are stored in demo) --------
  insert into public.documents (organization_id, title, doc_type, description, source_system, owner_employee_id, department_id,
                                document_date, valid_until, last_reviewed_at, data_origin)
  select o, x.t, x.dt, x.dsc, x.src, app.demo_ref(o,'employees','full_name',x.own), app.demo_ref(o,'departments','code',x.dep),
         (current_date - x.age), x.vu, x.rv, 'seed'
    from (values
      ('Sổ bán hàng 2025–2026 (Excel)', 'spreadsheet', 'Doanh thu theo khách hàng và tháng.', 'Máy tính phòng kế toán', 'Lý Thị Thanh Hà', 'KT', 20, null::date, current_date - 20),
      ('File công nợ khách hàng – bản "FINAL_v3"', 'spreadsheet', 'Một trong 4 bản file công nợ đang tồn tại song song.', 'Máy tính phòng kế toán', 'Đỗ Thị Lan', 'KT', 15, null, null),
      ('Hợp đồng nguyên tắc với Nhà thầu Tân Thịnh', 'paper_reference', 'Bản giấy lưu tủ hồ sơ Ban Giám đốc.', 'Tủ hồ sơ BGD', 'Trần Minh Khang', 'BGD', 400, current_date + 120, current_date - 300),
      ('Sổ kho viết tay quý IV', 'paper_reference', 'Sổ nhập–xuất kho ghi tay.', 'Kho Dĩ An', 'Bùi Văn Lực', 'KV', 10, null, null),
      ('Biên bản phỏng vấn Kế toán trưởng', 'note', 'Ghi chú phỏng vấn trong buổi khảo sát.', 'Ghi chép khảo sát', 'Phan Hoàng Yến', 'HCNS', 30, null, null),
      ('Bảng giá bán tháng 11', 'spreadsheet', 'Bảng giá có 3 phiên bản khác nhau trên 3 máy.', 'Google Sheets (chưa kết nối)', 'Lê Quốc Bảo', 'KD', 35, current_date - 5, null)
    ) as x(t, dt, dsc, src, own, dep, age, vu, rv);

  -- Evidence ---------------------------------------------------------
  insert into public.evidence (organization_id, title, description, source_type, source_description, document_id,
    collected_at, collected_by_employee_id, verification_status, verification_note, basis, data_origin, created_at, verified_at)
  select o, x.t, x.dsc, x.st, x.src,
         case when x.doc is null then null else app.demo_ref(o,'documents','title',x.doc) end,
         current_date - x.age, app.demo_ref(o,'employees','full_name',x.by), x.vs, x.vn, x.b, 'seed',
         d - (x.age || ' days')::interval, case when x.vs = 'verified' then d - ((x.age - 1) || ' days')::interval end
    from (values
      ('Hòa Phong chiếm 72% giá trị xi măng nhập 6 tháng gần nhất', 'Tổng hợp từ sổ mua hàng: 7,4 tỷ / 10,3 tỷ đồng.', 'data_record', 'Sổ mua hàng 6 tháng (phòng Mua hàng)', null, 'Đặng Văn Hùng', 'verified', 'Đối chiếu với hóa đơn VAT đầu vào.', 'actual', 63),
      ('Tân Thịnh chiếm 35% doanh thu năm 2026 (đến tháng 11)', null, 'data_record', 'Sổ bán hàng 2025–2026', 'Sổ bán hàng 2025–2026 (Excel)', 'Lý Thị Thanh Hà', 'verified', 'Kế toán trưởng xác nhận số liệu.', 'actual', 60),
      ('Công nợ Tân Thịnh quá hạn trung bình 52 ngày', 'Điều khoản hợp đồng: 30 ngày.', 'document', 'File công nợ khách hàng', 'File công nợ khách hàng – bản "FINAL_v3"', 'Lý Thị Thanh Hà', 'verified', null, 'actual', 58),
      ('Có 4 bản file công nợ khác nhau đang được sử dụng', 'Tìm thấy FINAL, FINAL_v2, FINAL_v3, "cong no moi" với số dư lệch nhau.', 'observation', 'Quan sát trực tiếp trên máy kế toán', 'File công nợ khách hàng – bản "FINAL_v3"', 'Phan Hoàng Yến', 'verified', 'Chụp màn hình thư mục lưu trong hồ sơ khảo sát.', 'actual', 56),
      ('Chỉ Kế toán trưởng có mật khẩu quản trị phần mềm kế toán', null, 'interview', 'Phỏng vấn Kế toán trưởng và Giám đốc', 'Biên bản phỏng vấn Kế toán trưởng', 'Phan Hoàng Yến', 'verified', 'Giám đốc xác nhận.', 'actual', 55),
      ('Thủ kho không có sơ đồ vị trí hàng', 'Hàng được tìm theo trí nhớ thủ kho.', 'observation', 'Quan sát tại kho Dĩ An', 'Sổ kho viết tay quý IV', 'Phan Hoàng Yến', 'verified', null, 'actual', 50),
      ('Đơn hàng qua Zalo không được ghi vào sổ trong 1–2 ngày', '12/40 đơn tháng 10 ghi sổ trễ.', 'data_record', 'Đối chiếu tin nhắn Zalo với sổ bán hàng tháng 10', 'Sổ bán hàng 2025–2026 (Excel)', 'Phạm Thu Trang', 'unverified', null, 'actual', 40),
      ('Thời gian chờ duyệt chiết khấu trung bình 1,5 ngày', 'Ước tính từ phỏng vấn nhân viên kinh doanh; chưa có log.', 'interview', 'Phỏng vấn 3 nhân viên kinh doanh', null, 'Lê Quốc Bảo', 'unverified', null, 'estimate', 38),
      ('Gạch mẫu cũ tồn hơn 14 tháng', 'Khoảng 2.100 m² gạch mẫu ngừng sản xuất.', 'observation', 'Kiểm kê thực tế dãy C', 'Sổ kho viết tay quý IV', 'Bùi Văn Lực', 'verified', null, 'actual', 35),
      ('Bảng giá tháng 11 có 3 phiên bản khác nhau', null, 'document', 'So sánh 3 file bảng giá', 'Bảng giá bán tháng 11', 'Huỳnh Ngọc Mai', 'disputed', 'Phòng KD cho rằng chỉ có 1 bản đang dùng.', 'actual', 30),
      ('Hòa Phong yêu cầu thanh toán trước 50% từ quý III', null, 'document', 'Thư thông báo điều khoản thanh toán của nhà máy', null, 'Đặng Văn Hùng', 'verified', null, 'actual', 28),
      ('Xe 5 tấn chạy dưới 40% tải trong tháng 10', 'Ước tính từ phiếu giao hàng.', 'data_record', 'Phiếu giao hàng tháng 10', null, 'Ngô Văn Tài', 'unverified', null, 'estimate', 20),
      ('Đã có nhà cung cấp xi măng thứ hai đạt chuẩn mác', 'Báo giá và chứng chỉ chất lượng nhận ngày 02/12.', 'document', 'Báo giá và chứng chỉ chất lượng nhà cung cấp mới', null, 'Đặng Văn Hùng', 'verified', null, 'actual', 12)
    ) as x(t, dsc, st, src, doc, by, vs, vn, b, age);

  insert into public.evidence_resources (organization_id, evidence_id, resource_id)
  select o, app.demo_ref(o,'evidence','title',x.e), app.demo_ref(o,'resources','name',x.r)
    from (values
      ('Hòa Phong chiếm 72% giá trị xi măng nhập 6 tháng gần nhất', 'Nhà máy Xi măng Hòa Phong (mẫu)'),
      ('Tân Thịnh chiếm 35% doanh thu năm 2026 (đến tháng 11)', 'Nhà thầu Xây dựng Tân Thịnh (mẫu)'),
      ('Công nợ Tân Thịnh quá hạn trung bình 52 ngày', 'Nhà thầu Xây dựng Tân Thịnh (mẫu)'),
      ('Có 4 bản file công nợ khác nhau đang được sử dụng', 'File Excel theo dõi công nợ khách hàng'),
      ('Chỉ Kế toán trưởng có mật khẩu quản trị phần mềm kế toán', 'Kế toán trưởng – Đỗ Thị Lan'),
      ('Chỉ Kế toán trưởng có mật khẩu quản trị phần mềm kế toán', 'Phần mềm kế toán (cài trên máy chủ văn phòng)'),
      ('Thủ kho không có sơ đồ vị trí hàng', 'Thủ kho – Bùi Văn Lực'),
      ('Thủ kho không có sơ đồ vị trí hàng', 'Kho Dĩ An (1.200 m²)'),
      ('Đơn hàng qua Zalo không được ghi vào sổ trong 1–2 ngày', 'Nhóm Zalo đặt hàng của nhà thầu'),
      ('Thời gian chờ duyệt chiết khấu trung bình 1,5 ngày', 'Quy trình duyệt giá và chiết khấu'),
      ('Gạch mẫu cũ tồn hơn 14 tháng', 'Tồn kho gạch ốp lát mẫu cũ'),
      ('Bảng giá tháng 11 có 3 phiên bản khác nhau', 'Bảng giá bán theo khách hàng'),
      ('Hòa Phong yêu cầu thanh toán trước 50% từ quý III', 'Nhà máy Xi măng Hòa Phong (mẫu)'),
      ('Xe 5 tấn chạy dưới 40% tải trong tháng 10', 'Đội xe tải giao hàng (3 xe)'),
      ('Đã có nhà cung cấp xi măng thứ hai đạt chuẩn mác', 'Nhà máy Xi măng Hòa Phong (mẫu)')
    ) as x(e, r);

  -- Findings ---------------------------------------------------------
  insert into public.findings (organization_id, title, description, kind, principle, assertion_type, severity, location,
    estimated_impact, impact_amount, impact_basis, responsible_employee_id, department_id, status, status_changed_at, status_note, data_origin, created_at)
  select o, x.t, x.dsc, x.k, x.p, x.a, x.sev, x.loc, x.imp, x.amt, x.ib,
         app.demo_ref(o,'employees','full_name',x.resp), app.demo_ref(o,'departments','code',x.dep),
         x.st, d - (x.chg || ' days')::interval, x.note, 'seed', d - (x.age || ' days')::interval
    from (values
      ('Phụ thuộc tập trung vào một nhà cung cấp xi măng', '72% giá trị xi măng nhập đến từ Hòa Phong; hợp đồng lớn nhất yêu cầu đúng mác của nhà máy này.', 'concentration', 13, 'fact', 5, 'Phòng Mua hàng', 'Gián đoạn nguồn xi măng có thể dừng giao hàng cho ~35% doanh thu.', null::numeric, null::text, 'Đặng Văn Hùng', 'MH', 'in_progress', 10, null::text, 62),
      ('Tập trung doanh thu vào một nhà thầu', 'Tân Thịnh chiếm 35% doanh thu và đang chậm thanh toán.', 'concentration', 13, 'fact', 4, 'Phòng Kinh doanh', 'Rủi ro dòng tiền nếu Tân Thịnh chậm hoặc ngừng đặt hàng.', null, null, 'Lê Quốc Bảo', 'KD', 'analyzed', 45, null, 59),
      ('Toàn bộ công nợ phụ thuộc vào một người', 'Kế toán trưởng là người duy nhất hiểu file công nợ và có mật khẩu phần mềm kế toán.', 'dependency', 14, 'fact', 5, 'Kế toán – Tài chính', 'Nếu người này nghỉ, công ty mất khả năng theo dõi công nợ trong nhiều tuần.', null, null, 'Trần Minh Khang', 'KT', 'approved', 20, null, 55),
      ('Thông tin công nợ bị phân mảnh thành nhiều bản', 'Bốn bản file công nợ có số dư khác nhau.', 'duplicate_information', 17, 'fact', 4, 'Máy tính phòng kế toán', 'Sai lệch công nợ, khó thu hồi nợ đúng hạn.', null, null, 'Đỗ Thị Lan', 'KT', 'verified', 6, null, 56),
      ('Công nợ quá hạn của khách hàng lớn kéo dài', 'Quá hạn trung bình 52 ngày so với điều khoản 30 ngày.', 'bottleneck', 16, 'fact', 4, 'Kế toán – Tài chính', 'Vốn bị giữ trong khoản phải thu thay vì quay vòng nhập hàng.', 1850000000, 'actual', 'Lý Thị Thanh Hà', 'KT', 'analyzed', 30, null, 57),
      ('Duyệt chiết khấu là điểm nghẽn bán hàng', 'Mọi chiết khấu > 3% chờ Giám đốc duyệt qua điện thoại.', 'bottleneck', 14, 'hypothesis', 3, 'Phòng Kinh doanh', 'Có thể làm mất đơn gấp của nhà thầu.', null, null, 'Lê Quốc Bảo', 'KD', 'detected', 37, null, 37),
      ('Gạch mẫu cũ chiếm chỗ và giữ vốn', 'Khoảng 2.100 m² gạch ngừng sản xuất tồn hơn 14 tháng.', 'unused_resource', 17, 'fact', 3, 'Kho Dĩ An – dãy C', 'Vốn bị khóa trong hàng tồn chậm luân chuyển.', 260000000, 'estimate', 'Bùi Văn Lực', 'KV', 'in_progress', 8, null, 34),
      ('Kiến thức vị trí hàng chỉ nằm trong đầu thủ kho', 'Không có sơ đồ kho hay mã vị trí.', 'dependency', 13, 'interpretation', 4, 'Kho Dĩ An', 'Giao hàng chậm khi thủ kho vắng mặt.', null, null, 'Bùi Văn Lực', 'KV', 'analyzed', 25, null, 49),
      ('Đơn hàng Zalo ghi sổ trễ', 'Đơn qua Zalo ghi vào sổ bán hàng trễ 1–2 ngày.', 'process_delay', 15, 'hypothesis', 3, 'Phòng Kinh doanh', 'Số liệu bán hàng và tồn kho không khớp theo ngày.', null, null, 'Phạm Thu Trang', 'KD', 'detected', 39, null, 39),
      ('Xe tải 5 tấn sử dụng thấp', 'Ước tính chạy dưới 40% tải.', 'unused_resource', 17, 'hypothesis', 2, 'Kho vận', null, null, null, 'Ngô Văn Tài', 'KV', 'detected', 19, null, 19),
      ('Bảng giá không thống nhất giữa các máy', 'Có thể có 3 phiên bản bảng giá tháng 11.', 'duplicate_information', 15, 'hypothesis', 3, 'Phòng Kinh doanh', null, null, null, 'Lê Quốc Bảo', 'KD', 'closed', 3, 'Phòng KD xác nhận chỉ dùng 1 bản; hai bản còn lại là bản nháp đã xóa.', 29)
    ) as x(t, dsc, k, p, a, sev, loc, imp, amt, ib, resp, dep, st, chg, note, age);

  insert into public.finding_evidence (organization_id, finding_id, evidence_id)
  select o, app.demo_ref(o,'findings','title',x.f), app.demo_ref(o,'evidence','title',x.e)
    from (values
      ('Phụ thuộc tập trung vào một nhà cung cấp xi măng', 'Hòa Phong chiếm 72% giá trị xi măng nhập 6 tháng gần nhất'),
      ('Phụ thuộc tập trung vào một nhà cung cấp xi măng', 'Hòa Phong yêu cầu thanh toán trước 50% từ quý III'),
      ('Phụ thuộc tập trung vào một nhà cung cấp xi măng', 'Đã có nhà cung cấp xi măng thứ hai đạt chuẩn mác'),
      ('Tập trung doanh thu vào một nhà thầu', 'Tân Thịnh chiếm 35% doanh thu năm 2026 (đến tháng 11)'),
      ('Tập trung doanh thu vào một nhà thầu', 'Công nợ Tân Thịnh quá hạn trung bình 52 ngày'),
      ('Toàn bộ công nợ phụ thuộc vào một người', 'Chỉ Kế toán trưởng có mật khẩu quản trị phần mềm kế toán'),
      ('Toàn bộ công nợ phụ thuộc vào một người', 'Có 4 bản file công nợ khác nhau đang được sử dụng'),
      ('Thông tin công nợ bị phân mảnh thành nhiều bản', 'Có 4 bản file công nợ khác nhau đang được sử dụng'),
      ('Công nợ quá hạn của khách hàng lớn kéo dài', 'Công nợ Tân Thịnh quá hạn trung bình 52 ngày'),
      ('Gạch mẫu cũ chiếm chỗ và giữ vốn', 'Gạch mẫu cũ tồn hơn 14 tháng'),
      ('Kiến thức vị trí hàng chỉ nằm trong đầu thủ kho', 'Thủ kho không có sơ đồ vị trí hàng'),
      ('Duyệt chiết khấu là điểm nghẽn bán hàng', 'Thời gian chờ duyệt chiết khấu trung bình 1,5 ngày'),
      ('Đơn hàng Zalo ghi sổ trễ', 'Đơn hàng qua Zalo không được ghi vào sổ trong 1–2 ngày'),
      ('Bảng giá không thống nhất giữa các máy', 'Bảng giá tháng 11 có 3 phiên bản khác nhau')
    ) as x(f, e);

  insert into public.finding_resources (organization_id, finding_id, resource_id)
  select o, app.demo_ref(o,'findings','title',x.f), app.demo_ref(o,'resources','name',x.r)
    from (values
      ('Phụ thuộc tập trung vào một nhà cung cấp xi măng', 'Nhà máy Xi măng Hòa Phong (mẫu)'),
      ('Tập trung doanh thu vào một nhà thầu', 'Nhà thầu Xây dựng Tân Thịnh (mẫu)'),
      ('Toàn bộ công nợ phụ thuộc vào một người', 'Kế toán trưởng – Đỗ Thị Lan'),
      ('Toàn bộ công nợ phụ thuộc vào một người', 'Phần mềm kế toán (cài trên máy chủ văn phòng)'),
      ('Thông tin công nợ bị phân mảnh thành nhiều bản', 'File Excel theo dõi công nợ khách hàng'),
      ('Công nợ quá hạn của khách hàng lớn kéo dài', 'Nhà thầu Xây dựng Tân Thịnh (mẫu)'),
      ('Duyệt chiết khấu là điểm nghẽn bán hàng', 'Quy trình duyệt giá và chiết khấu'),
      ('Gạch mẫu cũ chiếm chỗ và giữ vốn', 'Tồn kho gạch ốp lát mẫu cũ'),
      ('Kiến thức vị trí hàng chỉ nằm trong đầu thủ kho', 'Thủ kho – Bùi Văn Lực'),
      ('Kiến thức vị trí hàng chỉ nằm trong đầu thủ kho', 'Kho Dĩ An (1.200 m²)'),
      ('Đơn hàng Zalo ghi sổ trễ', 'Nhóm Zalo đặt hàng của nhà thầu'),
      ('Xe tải 5 tấn sử dụng thấp', 'Đội xe tải giao hàng (3 xe)'),
      ('Bảng giá không thống nhất giữa các máy', 'Bảng giá bán theo khách hàng')
    ) as x(f, r);

  -- Recommendations --------------------------------------------------
  insert into public.recommendations (organization_id, title, description, rationale, expected_benefit, priority, effort,
    responsible_employee_id, due_date, status, data_origin, created_at)
  select o, x.t, x.dsc, x.why, x.ben, x.p, x.ef, app.demo_ref(o,'employees','full_name',x.resp), current_date + x.due, x.st, 'seed',
         d - (x.age || ' days')::interval
    from (values
      ('Đưa nhà cung cấp xi măng thứ hai vào danh sách mua', 'Đặt thử 15% sản lượng xi măng tháng tới với nhà cung cấp mới đã đạt chuẩn mác.', 'Giảm phụ thuộc 72% vào một nhà máy.', 'Có nguồn dự phòng; tăng sức đàm phán điều khoản thanh toán.', 5, 'medium', 'Đặng Văn Hùng', 20, 'in_progress', 11),
      ('Chuyển giao và chia sẻ quyền quản trị kế toán', 'Lập tài khoản quản trị thứ hai cho Giám đốc; ghi lại cấu trúc file công nợ thành hướng dẫn 2 trang.', 'Một người nắm toàn bộ công nợ là rủi ro liên tục.', 'Không gián đoạn khi kế toán trưởng vắng mặt.', 5, 'low', 'Trần Minh Khang', 10, 'accepted', 19),
      ('Hợp nhất file công nợ về một bản duy nhất', 'Chọn một bản gốc, lưu trữ các bản cũ ở thư mục "Lưu trữ", ghi rõ người được sửa.', 'Bốn bản đang lệch số dư.', 'Số công nợ đáng tin cậy để đòi nợ.', 4, 'low', 'Đỗ Thị Lan', -2, 'done', 50),
      ('Áp dụng nhắc nợ theo mốc 30/45/60 ngày cho khách hàng lớn', 'Kế toán công nợ gửi nhắc nợ theo mốc; Giám đốc gọi trực tiếp ở mốc 60 ngày.', 'Quá hạn trung bình 52 ngày giữ ~1,85 tỷ đồng.', 'Giải phóng vốn lưu động cho nhập hàng.', 4, 'low', 'Lý Thị Thanh Hà', 14, 'proposed', 28),
      ('Thanh lý gạch mẫu cũ theo lô cho cửa hàng VLXD', 'Bán theo lô có chiết khấu cho 3–5 cửa hàng; giải phóng dãy C.', 'Hàng tồn >14 tháng giữ vốn và chiếm chỗ.', 'Thu hồi một phần vốn, giải phóng mặt bằng kho.', 3, 'medium', 'Phạm Thu Trang', 30, 'in_progress', 30),
      ('Lập sơ đồ vị trí kho và mã vị trí kệ', 'Vẽ sơ đồ kho đơn giản, dán mã kệ, ghi vị trí vào sổ kho.', 'Chỉ thủ kho biết vị trí hàng.', 'Người khác có thể xuất hàng khi thủ kho vắng.', 4, 'low', 'Bùi Văn Lực', 21, 'proposed', 22)
    ) as x(t, dsc, why, ben, p, ef, resp, due, st, age);

  insert into public.recommendation_findings (organization_id, recommendation_id, finding_id)
  select o, app.demo_ref(o,'recommendations','title',x.r), app.demo_ref(o,'findings','title',x.f)
    from (values
      ('Đưa nhà cung cấp xi măng thứ hai vào danh sách mua', 'Phụ thuộc tập trung vào một nhà cung cấp xi măng'),
      ('Chuyển giao và chia sẻ quyền quản trị kế toán', 'Toàn bộ công nợ phụ thuộc vào một người'),
      ('Hợp nhất file công nợ về một bản duy nhất', 'Thông tin công nợ bị phân mảnh thành nhiều bản'),
      ('Hợp nhất file công nợ về một bản duy nhất', 'Toàn bộ công nợ phụ thuộc vào một người'),
      ('Áp dụng nhắc nợ theo mốc 30/45/60 ngày cho khách hàng lớn', 'Công nợ quá hạn của khách hàng lớn kéo dài'),
      ('Áp dụng nhắc nợ theo mốc 30/45/60 ngày cho khách hàng lớn', 'Tập trung doanh thu vào một nhà thầu'),
      ('Thanh lý gạch mẫu cũ theo lô cho cửa hàng VLXD', 'Gạch mẫu cũ chiếm chỗ và giữ vốn'),
      ('Lập sơ đồ vị trí kho và mã vị trí kệ', 'Kiến thức vị trí hàng chỉ nằm trong đầu thủ kho')
    ) as x(r, f);

  -- Decisions --------------------------------------------------------
  insert into public.decisions (organization_id, title, description, expected_impact, risk, decision_owner_employee_id,
    decision_date, review_date, status, data_origin, created_at)
  select o, x.t, x.dsc, x.imp, x.rk, app.demo_ref(o,'employees','full_name',x.own),
         case when x.st = 'draft' then null else current_date - x.age end,
         case when x.rv is null then null else current_date + x.rv end, x.st, 'seed', d - (x.age || ' days')::interval
    from (values
      ('Hợp nhất file công nợ, chỉ kế toán công nợ được sửa', 'Từ ngày quyết định, chỉ một file công nợ gốc được sử dụng; các bản khác chuyển vào thư mục lưu trữ chỉ đọc.', 'Số dư công nợ thống nhất, đối chiếu cuối tháng < 1 ngày.', 'Kế toán cần thời gian làm quen.', 'Trần Minh Khang', 48, null::int, 'completed'),
      ('Mua thử xi măng từ nhà cung cấp thứ hai', 'Đặt 15% sản lượng xi măng tháng 12 với nhà cung cấp mới đã đạt chuẩn mác.', 'Tỷ trọng Hòa Phong giảm từ 72% xuống ≤ 60% trong quý I.', 'Chất lượng giao hàng của nhà cung cấp mới chưa được kiểm chứng.', 'Trần Minh Khang', 9, 60, 'implementing'),
      ('Thanh lý gạch mẫu cũ có chiết khấu tối đa 25%', 'Cho phép phòng KD bán theo lô với chiết khấu tối đa 25%.', 'Thu hồi khoảng 190 triệu đồng và giải phóng dãy C trong 60 ngày.', 'Bán dưới giá vốn.', 'Nguyễn Thị Hồng Nhung', 26, 35, 'implementing'),
      ('Bổ sung tài khoản quản trị kế toán thứ hai', 'Dự thảo: Giám đốc giữ tài khoản quản trị thứ hai, lưu trong phong bì niêm phong.', 'Không còn phụ thuộc một người vào quyền truy cập phần mềm kế toán.', null, 'Trần Minh Khang', 2, null, 'draft')
    ) as x(t, dsc, imp, rk, own, age, rv, st);

  insert into public.decision_evidence (organization_id, decision_id, evidence_id)
  select o, app.demo_ref(o,'decisions','title',x.dc), app.demo_ref(o,'evidence','title',x.e)
    from (values
      ('Hợp nhất file công nợ, chỉ kế toán công nợ được sửa', 'Có 4 bản file công nợ khác nhau đang được sử dụng'),
      ('Mua thử xi măng từ nhà cung cấp thứ hai', 'Hòa Phong chiếm 72% giá trị xi măng nhập 6 tháng gần nhất'),
      ('Mua thử xi măng từ nhà cung cấp thứ hai', 'Đã có nhà cung cấp xi măng thứ hai đạt chuẩn mác'),
      ('Thanh lý gạch mẫu cũ có chiết khấu tối đa 25%', 'Gạch mẫu cũ tồn hơn 14 tháng'),
      ('Bổ sung tài khoản quản trị kế toán thứ hai', 'Chỉ Kế toán trưởng có mật khẩu quản trị phần mềm kế toán')
    ) as x(dc, e);

  insert into public.decision_recommendations (organization_id, decision_id, recommendation_id)
  select o, app.demo_ref(o,'decisions','title',x.dc), app.demo_ref(o,'recommendations','title',x.r)
    from (values
      ('Hợp nhất file công nợ, chỉ kế toán công nợ được sửa', 'Hợp nhất file công nợ về một bản duy nhất'),
      ('Mua thử xi măng từ nhà cung cấp thứ hai', 'Đưa nhà cung cấp xi măng thứ hai vào danh sách mua'),
      ('Thanh lý gạch mẫu cũ có chiết khấu tối đa 25%', 'Thanh lý gạch mẫu cũ theo lô cho cửa hàng VLXD'),
      ('Bổ sung tài khoản quản trị kế toán thứ hai', 'Chuyển giao và chia sẻ quyền quản trị kế toán')
    ) as x(dc, r);

  -- Outcomes ---------------------------------------------------------
  insert into public.outcomes (organization_id, decision_id, expected_outcome, actual_outcome, metric_name, unit,
    expected_value, actual_value, measured_at, lessons_learned, verification_status, data_origin, created_at, verified_at)
  values
    (o, app.demo_ref(o,'decisions','title','Hợp nhất file công nợ, chỉ kế toán công nợ được sửa'),
     'Đối chiếu công nợ cuối tháng hoàn thành trong 1 ngày.',
     'Đối chiếu tháng 11 hoàn thành trong 1,5 ngày; số dư khớp với phần mềm kế toán.',
     'Thời gian đối chiếu cuối tháng', 'ngày', 1, 1.5, current_date - 6,
     'Cần thêm một buổi hướng dẫn cho kế toán công nợ; thời gian sẽ giảm khi quen quy trình.', 'verified', 'seed', d - interval '6 days', d - interval '5 days'),
    (o, app.demo_ref(o,'decisions','title','Thanh lý gạch mẫu cũ có chiết khấu tối đa 25%'),
     'Thu hồi khoảng 190 triệu đồng trong 60 ngày.',
     'Sau 3 tuần đã bán 2 lô, thu 78 triệu đồng (giữa kỳ).',
     'Tiền thu từ thanh lý', 'triệu đồng', 190, 78, current_date - 4,
     'Cửa hàng ở tỉnh ưa chuộng lô nhỏ hơn dự kiến.', 'unverified', 'seed', d - interval '4 days', null);

  perform set_config('app.seeding', 'off', true);
end $$;

revoke all on function app.seed_demo(uuid) from public, anon, authenticated;
revoke all on function app.demo_ref(uuid, text, text, text) from public, anon, authenticated;
