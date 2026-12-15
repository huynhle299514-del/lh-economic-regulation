import { expect, test, type Browser, type Page } from "@playwright/test";
import { dialog, expectToast, selectByText, signUp, uniqueEmail } from "./helpers";

// Phase 3: LH consulting operations, end to end, with two people in two
// separate browser sessions: an LH consultant and the client's owner.
test.describe.configure({ mode: "serial" });

let lh: Page;
let owner: Page;
let lhSlug = "";
let clientSlug = "";
let projectUrl = "";
const ownerEmail = uniqueEmail("chu-dn");

async function newPage(browser: Browser) {
  const ctx = await browser.newContext();
  return ctx.newPage();
}

test.beforeAll(async ({ browser }) => {
  lh = await newPage(browser);
  owner = await newPage(browser);
});
test.afterAll(async () => {
  await lh.context().close();
  await owner.context().close();
});

test("LH workspace: Command Center and the five configurable packages", async () => {
  await signUp(lh, "Tư Vấn LH", uniqueEmail("lh"));
  await lh.getByLabel("Tên đơn vị tư vấn").fill("LH Services E2E");
  await lh.getByRole("button", { name: "Tạo không gian tư vấn" }).click();
  await expect(lh).toHaveURL(/\/overview$/);
  lhSlug = new URL(lh.url()).pathname.split("/")[1];
  await expect(lh.getByRole("heading", { level: 1, name: /Trung tâm điều hành LH/ })).toBeVisible();
  const nav = lh.getByRole("navigation", { name: "Điều hướng chính" });
  for (const [vi, en] of [["Khách hàng tiềm năng", "Leads"], ["Khách hàng", "Clients"], ["Gói dịch vụ", "Service Packages"], ["Dự án", "Projects"], ["Không gian kiểm toán", "Audit Workspace"]]) {
    await expect(nav.getByRole("link", { name: new RegExp(`^${vi}\\s*${en}$`) })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: /Thị trường/ })).toHaveCount(0); // business modules are not part of the LH workspace

  await lh.goto(`/${lhSlug}/packages`);
  for (const code of ["BIA", "IMS", "KPS", "EDS", "AIBOS"]) await expect(lh.getByText(code, { exact: true })).toBeVisible();
  await lh.getByRole("button", { name: "Cấu hình Kiểm toán Thông tin Doanh nghiệp" }).click();
  const d = await dialog(lh);
  await d.getByLabel("Giá cơ sở (VND)").fill("25.000.000");
  await d.getByLabel("Thời lượng mặc định (ngày)").fill("10");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(lh, "Đã cập nhật gói dịch vụ.");
  const bia = lh.getByRole("group", { name: "Kiểm toán Thông tin Doanh nghiệp" });
  await expect(bia).toContainText("25.000.000");
  await expect(bia).toContainText("10 ngày");
});

test("lead → client creates a separate client workspace", async () => {
  await lh.goto(`/${lhSlug}/leads`);
  await lh.getByRole("button", { name: "Thêm khách hàng tiềm năng" }).first().click();
  const d = await dialog(lh);
  await d.getByLabel("Tên doanh nghiệp").fill("Công ty Gạch Men Bình Phước");
  await d.getByLabel("Người liên hệ").fill("Anh Phước");
  await d.getByLabel("Email").fill(ownerEmail);
  await selectByText(d.getByLabel("Gói quan tâm"), /BIA/);
  await d.getByLabel("Giá trị ước tính (VND)").fill("25.000.000");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(lh, "Đã thêm khách hàng tiềm năng.");
  await lh.getByRole("button", { name: "Chuyển sang Đã liên hệ" }).click();
  await expectToast(lh, "Đã chuyển giai đoạn.");

  await lh.getByRole("button", { name: "Chuyển Công ty Gạch Men Bình Phước thành khách hàng" }).click();
  const c = await dialog(lh);
  await expect(c.getByLabel("Email chủ doanh nghiệp")).toHaveValue(ownerEmail);
  await c.getByRole("button", { name: "Chuyển thành khách hàng" }).click();
  await expect(lh).toHaveURL(new RegExp(`/${lhSlug}/clients/[0-9a-f-]{36}$`));
  await expect(lh.getByRole("heading", { level: 1, name: /Công ty Gạch Men Bình Phước/ })).toBeVisible();
  await expect(lh.getByRole("link", { name: "Mở không gian" })).toBeVisible();
});

test("a BIA project sets up deliverables, the 10-step audit and the stage flow", async () => {
  await lh.getByRole("button", { name: "Tạo dự án" }).click();
  const d = await dialog(lh);
  await selectByText(d.getByLabel("Gói dịch vụ"), /BIA/);
  await d.getByLabel("Tên dự án").fill("Kiểm toán thông tin 2027");
  await d.getByLabel("Phạm vi").fill("Thông tin bán hàng, kho và công nợ");
  await d.getByLabel("Ngân sách (VND)").fill("25.000.000");
  await d.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(lh).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  projectUrl = new URL(lh.url()).pathname;
  clientSlug = projectUrl.split("/")[1];
  expect(clientSlug).not.toBe(lhSlug); // the project lives in the client's workspace
  await expect(lh.getByRole("heading", { level: 1, name: /Kiểm toán thông tin 2027/ })).toBeVisible();
  await expect(lh.locator('[aria-current="step"]')).toHaveText(/Khám phá/);
  await expect(lh.getByText("Tư vấn viên LH")).toBeVisible(); // consultant mode inside the client workspace

  await lh.getByRole("button", { name: "Chuyển giai đoạn" }).click();
  const s = await dialog(lh);
  await s.getByLabel("Giai đoạn").selectOption("diagnosis");
  await s.getByRole("button", { name: "Chuyển giai đoạn" }).click();
  await expectToast(lh, "Đã chuyển giai đoạn dự án.");
  await expect(lh.locator('[aria-current="step"]')).toHaveText(/Chẩn đoán/);

  await lh.goto(projectUrl + "/deliverables");
  await expect(lh.getByRole("cell", { name: /Báo cáo chẩn đoán \(5 chương\)/ }).first()).toBeVisible();
  await expect(lh.locator("tbody tr")).toHaveCount(6);
});

test("audit workspace: steps, meeting notes become evidence", async () => {
  await lh.goto(projectUrl + "/audit");
  await expect(lh.getByText("10. Bàn giao cho khách hàng")).toBeVisible();
  await lh.getByRole("button", { name: "Cập nhật bước 1", exact: true }).click();
  let d = await dialog(lh);
  await d.getByLabel("Trạng thái").selectOption("done");
  await d.getByLabel("Ghi chú").fill("Đã họp khởi động với chủ doanh nghiệp.");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(lh, "Đã cập nhật bước kiểm toán.");
  await expect(lh.getByRole("group", { name: "Bước đã xong" })).toContainText("1/10");

  await lh.getByRole("button", { name: "Ghi biên bản" }).click();
  d = await dialog(lh);
  await d.getByLabel("Tiêu đề").fill("Phỏng vấn kế toán trưởng");
  await d.getByLabel("Người tham gia").fill("Chị Lan (kế toán)");
  await selectByText(d.getByLabel("Thuộc bước kiểm toán"), /^5\./);
  await d.getByLabel("Nội dung").fill("Đơn hàng được ghi ở sổ tay, Excel và Zalo; cuối tháng đối chiếu thủ công mất 3 ngày.");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(lh, "Đã ghi biên bản.");
  await lh.getByRole("button", { name: "Ghi nhận thành bằng chứng" }).click();
  await expectToast(lh, /Đã tạo bằng chứng/);
  await expect(lh.getByText(/Bằng chứng BC-/)).toBeVisible();
});

test("findings and recommendations link to the project; tasks track the work", async () => {
  await lh.goto(`/${clientSlug}/findings/new`);
  await lh.getByRole("textbox", { name: "Phát hiện", exact: true }).fill("Đơn hàng ghi ở ba nơi khác nhau");
  await lh.getByLabel("Loại phát hiện").selectOption("duplicate_information");
  await lh.getByLabel("Mức độ nghiêm trọng").selectOption("4");
  await lh.getByLabel("Mức độ khẳng định").selectOption("hypothesis");
  await lh.getByRole("button", { name: "Lưu phát hiện" }).click();
  await expect(lh).toHaveURL(/\/findings\/[0-9a-f-]{36}$/);

  await lh.goto(projectUrl + "/records");
  await lh.getByRole("button", { name: "Gắn hồ sơ" }).click();
  const d = await dialog(lh);
  await selectByText(d.getByRole("combobox", { name: "Hồ sơ", exact: true }), /Đơn hàng ghi ở ba nơi/);
  await d.getByRole("button", { name: "Gắn vào dự án" }).click();
  await expectToast(lh, "Đã gắn hồ sơ vào dự án.");
  const findings = lh.getByRole("group", { name: "Phát hiện" });
  await expect(findings).toContainText("Đơn hàng ghi ở ba nơi khác nhau");
  await expect(lh.getByRole("group", { name: "Bằng chứng" })).toContainText("Phỏng vấn kế toán trưởng");
  await expect(lh.getByRole("group", { name: "Bằng chứng" })).toContainText("Nội bộ tư vấn");

  // the finding page shows its project
  await findings.getByRole("link", { name: /PH-/ }).click();
  await expect(lh.getByText("Thuộc dự án tư vấn")).toBeVisible();
  await lh.getByRole("link", { name: "Đề xuất khuyến nghị" }).click();
  await lh.getByRole("textbox", { name: "Khuyến nghị", exact: true }).fill("Dùng một sổ đơn hàng chung");
  await lh.getByLabel("Hành động cụ thể").fill("Một bảng tính dùng chung cho bán hàng và kế toán.");
  await lh.getByLabel("Ưu tiên").selectOption("5");
  await lh.getByRole("button", { name: "Lưu khuyến nghị" }).click();
  await expect(lh).toHaveURL(/\/recommendations\/[0-9a-f-]{36}$/);

  await lh.goto(projectUrl + "/tasks");
  await lh.getByRole("button", { name: "Thêm nhiệm vụ" }).click();
  const t = await dialog(lh);
  await t.getByLabel("Nhiệm vụ").fill("Thu thập mẫu sổ đơn hàng");
  await t.getByRole("button", { name: "Lưu" }).click();
  await expectToast(lh, "Đã thêm nhiệm vụ.");
  await lh.getByRole("button", { name: "Bắt đầu" }).click();
  await expectToast(lh, "Đã cập nhật nhiệm vụ.");
  await lh.getByRole("button", { name: "Xong" }).click();
  await expectToast(lh, "Đã cập nhật nhiệm vụ.");
});

test("the diagnostic report is generated, traceable and published", async () => {
  await lh.goto(projectUrl + "/reports");
  await lh.getByLabel("Tóm tắt điều hành").fill("Thông tin đơn hàng bị phân tán ở ba nơi, gây chậm đối chiếu cuối tháng.");
  await lh.getByRole("button", { name: "Lập báo cáo (bản nháp)" }).click();
  await expect(lh).toHaveURL(/\/reports\/[0-9a-f-]{36}$/);
  for (const ch of ["1. Tóm tắt điều hành", "2. Bức tranh thông tin", "3. Đánh giá khoảng trống và rủi ro", "4. Sổ đăng ký bằng chứng", "5. Lộ trình cải tiến"]) {
    await expect(lh.getByRole("heading", { name: new RegExp(ch.replace(/[.()]/g, "\\$&")) })).toBeVisible();
  }
  await expect(lh.getByRole("group", { name: "Phát hiện" })).toContainText("1");
  await expect(lh.getByText("Dùng một sổ đơn hàng chung")).toBeVisible();
  await expect(lh.getByText("Dựa trên phát hiện:")).toBeVisible();

  // Phase 4 link: an AI-assisted summary, run for this project and approved by the consultant, goes into the draft
  const reportUrl = lh.url();
  await lh.goto(`/${clientSlug}/intelligence`);
  await selectByText(lh.getByLabel("Phạm vi dự án tư vấn"), /Kiểm toán thông tin 2027/);
  await lh.getByRole("checkbox", { name: /Tóm tắt báo cáo chẩn đoán/ }).check();
  await lh.getByRole("button", { name: "Chạy phân tích" }).click();
  await expectToast(lh, /Đã phân tích xong: \d+ gợi ý mới/);
  await lh.goto(`/${clientSlug}/intelligence?analysis=report_summary`);
  const ai = lh.locator("div.rounded-lg").filter({ hasText: "Tóm tắt chẩn đoán do AI hỗ trợ" }).first();
  await expect(ai).toContainText("Kiểm toán thông tin 2027");
  await expect(ai).toContainText(/ghi nhận 1 phát hiện/);
  await ai.getByRole("button", { name: "Duyệt" }).click();
  await (await dialog(lh)).getByRole("button", { name: "Duyệt" }).click();
  await expectToast(lh, /Đã duyệt/);
  await lh.goto(reportUrl);
  await expect(lh.getByRole("region", { name: "Tóm tắt do AI hỗ trợ" })).toContainText(/đã được Tư Vấn LH duyệt/);

  await lh.getByRole("button", { name: "Phát hành cho khách hàng" }).click();
  const d = await dialog(lh);
  await d.getByRole("button", { name: "Phát hành" }).click();
  await expectToast(lh, "Đã phát hành báo cáo cho khách hàng.");

  await lh.goto(projectUrl + "/deliverables");
  const row = lh.getByRole("row", { name: /Báo cáo chẩn đoán \(5 chương\)/ });
  await expect(row).toContainText("Đã gửi khách");
  // waive the other template deliverables with a reason, so the project can be handed over
  const planned = lh.locator("tbody tr").filter({ hasText: "Kế hoạch" });
  for (let i = 0; i < 5; i++) {
    await expect(planned).toHaveCount(5 - i);
    const open = planned.first();
    await open.getByRole("button", { name: /^Sửa / }).click();
    const w = await dialog(lh);
    await w.getByLabel("Trạng thái").selectOption("waived");
    await w.getByLabel("Lý do miễn trừ").fill("Gộp vào báo cáo chẩn đoán");
    await w.getByRole("button", { name: "Lưu" }).click();
    await expectToast(lh, "Đã cập nhật sản phẩm.");
  }
  await expect(lh.locator("tbody tr").filter({ hasText: "Miễn trừ" })).toHaveCount(5);
});

test("client portal: the owner joins, sees the engagement and accepts the report", async () => {
  await signUp(owner, "Chủ Doanh Nghiệp", ownerEmail);
  await owner.getByRole("button", { name: "Chấp nhận" }).click();
  await expect(owner).toHaveURL(new RegExp(`/${clientSlug}/overview$`));
  const nav = owner.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: /^Dự án cùng LH/ })).toBeVisible();
  await expect(owner.getByText("Chế độ chủ doanh nghiệp")).toBeVisible();

  // the consultant workspace is not the client's interface
  await owner.goto(projectUrl);
  await expect(owner).toHaveURL(new RegExp(`/${clientSlug}/portal$`));

  for (const q of ["Tôi đang có gì?", "Nó nằm ở đâu?", "Cái gì đang bị tắc?", "Cái gì đang có rủi ro?", "Tôi nên làm gì tiếp theo?"]) {
    await expect(owner.getByRole("group", { name: q })).toBeVisible();
  }
  const project = owner.getByRole("region", { name: "Dự án Kiểm toán thông tin 2027" });
  await expect(project).toContainText("Kiểm toán Thông tin Doanh nghiệp"); // the package they bought
  await expect(project.locator('[aria-current="step"]')).toHaveText(/Chẩn đoán/);
  await project.getByRole("button", { name: "Nghiệm thu" }).click();
  await expectToast(owner, "Đã nghiệm thu sản phẩm.");
  await expect(project.getByRole("group", { name: "Sản phẩm đã nghiệm thu" })).toContainText("6/6");

  await project.getByRole("link", { name: /CD-0001 · phiên bản 1/ }).click();
  await expect(owner.getByRole("heading", { name: /3\. Đánh giá khoảng trống và rủi ro/ })).toBeVisible();
  await expect(owner.getByText("Đơn hàng ghi ở ba nơi khác nhau").first()).toBeVisible();
  await expect(owner.getByRole("region", { name: "Tóm tắt do AI hỗ trợ" })).toContainText(/ghi nhận 1 phát hiện/);

  // the access trail shows what the consultant opened
  await owner.goto(`/${clientSlug}/portal`);
  await expect(owner.getByRole("cell", { name: "Cấp quyền" }).first()).toBeVisible();
  await expect(owner.getByRole("cell", { name: "Xem trang" }).first()).toBeVisible();

  // project diagnostics are read-only for the owner until a consultant grants editing
  await owner.goto(`/${clientSlug}/findings`);
  await owner.getByRole("link", { name: "Đơn hàng ghi ở ba nơi khác nhau" }).click();
  await expect(owner.getByText("Hồ sơ chẩn đoán: chỉ xem")).toBeVisible();
  await expect(owner.getByRole("link", { name: "Sửa" })).toHaveCount(0);
});

test("handover closes the project and revokes the consultant's access", async () => {
  await lh.goto(projectUrl);
  await expect(lh.getByText("Đủ điều kiện bàn giao.")).toBeVisible();
  await lh.getByRole("button", { name: "Bàn giao dự án" }).click();
  const d = await dialog(lh);
  await d.getByLabel("Nội dung bàn giao").fill("Đã bàn giao báo cáo chẩn đoán v1 và sổ bằng chứng.");
  await d.getByRole("button", { name: "Bàn giao và thu hồi quyền" }).click();
  await expect(lh).toHaveURL(new RegExp(`/${lhSlug}/projects\\?handover=`));
  await expect(lh.getByRole("status").filter({ hasText: "đã được thu hồi" })).toBeVisible();
  await expect(lh.getByRole("row", { name: /Kiểm toán thông tin 2027/ })).toContainText("Đã bàn giao");
  await expect(lh.getByRole("link", { name: "Kiểm toán thông tin 2027" })).toHaveCount(0);

  // the client workspace is gone for the consultant
  const res = await lh.goto(projectUrl);
  expect(res?.status()).toBe(404);

  // the owner keeps everything and sees the handover
  await owner.goto(`/${clientSlug}/portal`);
  await expect(owner.getByText(/Đã bàn giao/).first()).toBeVisible();
  await expect(owner.getByRole("cell", { name: "Thu hồi quyền" }).first()).toBeVisible();
  await owner.goto(`/${clientSlug}/findings`);
  await expect(owner.getByRole("link", { name: "Đơn hàng ghi ở ba nơi khác nhau" })).toBeVisible();
});
