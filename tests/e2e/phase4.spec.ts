import { expect, test, type Page } from "@playwright/test";
import { createOrg, dialog, expectToast, signUp, uniqueEmail } from "./helpers";

// Phase 4: AI suggestions on the demo organisation. Every suggestion is a
// labelled hypothesis that cites its source records; nothing becomes official
// until a person approves it; no data leaves without the owner's authorization.
test.describe.configure({ mode: "serial" });

let page: Page;
let slug = "";

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await signUp(page, "Chủ Doanh Nghiệp AI", uniqueEmail("ai4"));
  await createOrg(page, "Công ty AI thật");
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Tạo tổ chức dữ liệu mẫu" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  slug = new URL(page.url()).pathname.split("/")[1];
});
test.afterAll(() => page.close());

const card = (title: RegExp) => page.locator("div.rounded-lg").filter({ has: page.getByRole("heading", { name: title }) }).first();

test("the AI workspace starts with the built-in analyzer and nothing to review", async () => {
  await page.getByRole("link", { name: /Phân tích AI/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/intelligence$`));
  await expect(page.getByRole("heading", { name: /Phân tích AI/ })).toBeVisible();
  await expect(page.getByText("Bộ phân tích nội bộ dựa trên quy tắc. Không dữ liệu nào được gửi ra ngoài.")).toBeVisible();
  await expect(page.getByText("Không có gợi ý chờ duyệt")).toBeVisible();
  // the diagnostic-report summary needs a consulting project
  await expect(page.getByRole("checkbox", { name: /Tóm tắt báo cáo chẩn đoán/ })).toBeDisabled();
});

test("running the analyses produces labelled hypotheses that cite their sources", async () => {
  await page.getByRole("button", { name: "Chạy phân tích" }).click();
  await expectToast(page, /Đã phân tích xong: \d+ gợi ý mới chờ duyệt/);
  await expect(page.getByText("Giả thuyết do AI tạo").first()).toBeVisible();
  for (const label of ["Phân loại tài liệu", "Thông tin còn thiếu", "Phụ thuộc NCC & khách hàng", "So sánh theo thời gian", "Phân tích kết quả"]) {
    await expect(page.getByRole("link", { name: new RegExp(`^${label} \\(\\d+\\)$`) })).toBeVisible();
  }
  // a dependency suggestion quotes a share and links to the supplier/customer it rests on
  await page.getByRole("link", { name: /^Phụ thuộc NCC & khách hàng \(\d+\)$/ }).click();
  const dep = page.getByRole("list", { name: "Nhận định và nguồn trích dẫn" }).filter({ hasText: /chiếm/ }).first();
  await expect(dep).toContainText(/chiếm \d+(,\d)?%/);
  await expect(dep.getByRole("link", { name: /^(Nhà cung cấp|Khách hàng|Nguồn lực|Chứng từ) / }).first()).toBeVisible();
});

test("a suggestion shows what approval would do and where it came from", async () => {
  await page.getByRole("heading", { level: 3 }).getByRole("link").first().click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/intelligence/[0-9a-f-]{36}$`));
  await expect(page.getByText("Khi được duyệt")).toBeVisible();
  await expect(page.getByText(/Tạo một phát hiện dạng giả thuyết/)).toBeVisible();
  await expect(page.getByText("Bộ phân tích nội bộ (quy tắc)").first()).toBeVisible();
  await expect(page.getByText(/Bản ghi nguồn \(\d+\)/)).toBeVisible();

  // approve: it becomes a hypothesis finding with unverified AI evidence
  await page.getByRole("button", { name: "Duyệt" }).click();
  const d = await dialog(page);
  await d.getByLabel("Ghi chú duyệt (không bắt buộc)").fill("Đã đối chiếu số liệu mua hàng.");
  await d.getByRole("button", { name: "Duyệt" }).click();
  await expectToast(page, /Đã duyệt/);
  await expect(page.getByText("Đã duyệt", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Xem bản ghi đã tạo" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/findings/[0-9a-f-]{36}$`));
  await expect(page.getByText("Giả thuyết").first()).toBeVisible();
  await expect(page.getByText(/Phân tích AI AI-\d{4}/).first()).toBeVisible();
});

test("classifying a document and rejecting another suggestion", async () => {
  await page.goto(`/${slug}/intelligence?analysis=classification`);
  const contract = card(/Phân loại TL-0003 là "Hợp đồng"/);
  await expect(contract).toContainText('TL-0003 "Hợp đồng nguyên tắc với Nhà thầu Tân Thịnh" có từ khóa của loại "Hợp đồng".');
  await contract.getByRole("button", { name: "Duyệt" }).click();
  await (await dialog(page)).getByRole("button", { name: "Duyệt" }).click();
  await expectToast(page, /Đã duyệt/);
  await page.goto(`/${slug}/documents`);
  await expect(page.getByRole("row", { name: /TL-0003/ })).toContainText("Hợp đồng · AI");

  await page.goto(`/${slug}/intelligence?analysis=classification`);
  const other = page.locator("div.rounded-lg").filter({ has: page.getByRole("button", { name: "Từ chối" }) }).first();
  await other.getByRole("button", { name: "Từ chối" }).click();
  const d = await dialog(page);
  await d.getByRole("button", { name: "Từ chối" }).click();
  await expect(d.getByText("Ghi lý do từ chối.")).toBeVisible();
  await d.getByLabel("Lý do từ chối").fill("Phân loại chưa đúng với cách công ty lưu hồ sơ.");
  await d.getByRole("button", { name: "Từ chối" }).click();
  await expectToast(page, "Đã từ chối gợi ý.");
});

test("running again proposes nothing that was already suggested, and the run log records it", async () => {
  await page.goto(`/${slug}/intelligence`);
  await page.getByRole("button", { name: "Chạy phân tích" }).click();
  await expectToast(page, /Đã phân tích xong: 0 gợi ý mới chờ duyệt/);
  await page.getByRole("link", { name: "Nhật ký phân tích" }).click();
  const rows = page.getByRole("row");
  await expect(rows).toHaveCount(3); // header + 2 runs
  await expect(rows.nth(1)).toContainText("Hoàn tất");
  await expect(rows.nth(1)).toContainText("Bộ phân tích nội bộ (quy tắc)");
  await expect(rows.nth(1)).toContainText(/Phân loại tài liệu: 0 mới, \d+ đã có/);
  await expect(rows.nth(2)).toContainText(/Phân loại tài liệu: \d+ mới/);
});

test("external AI needs the owner's explicit authorization and a server key", async () => {
  await page.getByRole("link", { name: "Cấu hình AI" }).first().click();
  await expect(page.getByText("Gửi dữ liệu ra ngoài", { exact: true }).locator("..")).toContainText("Không");
  await page.getByLabel("Nhà cung cấp AI").selectOption("anthropic");
  await page.getByRole("button", { name: "Lưu cấu hình" }).click();
  await expect(page.getByText("Dịch vụ bên ngoài cần chủ doanh nghiệp xác nhận ủy quyền.")).toBeVisible();
  await page.getByRole("checkbox", { name: /Tôi là chủ doanh nghiệp và đồng ý/ }).check();
  await page.getByLabel(/Phạm vi ủy quyền/).fill("Chỉ phân loại tài liệu nội bộ, thử nghiệm tháng 12.");
  await page.getByRole("button", { name: "Lưu cấu hình" }).click();
  await expectToast(page, "Đã ủy quyền dùng dịch vụ AI bên ngoài.");
  await expect(page.getByText("Đã ủy quyền, chờ khóa máy chủ")).toBeVisible();
  await expect(page.getByText("Chỉ phân loại tài liệu nội bộ, thử nghiệm tháng 12.").last()).toBeVisible();

  // without a server key the run stays on the built-in analyzer and says so
  await page.goto(`/${slug}/intelligence`);
  await expect(page.getByText(/chưa có khóa API, nên đang chạy bộ phân tích nội bộ/)).toBeVisible();
  await page.getByRole("button", { name: "Chạy phân tích" }).click();
  await expectToast(page, /Chưa có khóa máy chủ cho dịch vụ AI bên ngoài, đã dùng bộ phân tích nội bộ/);

  // switching back clears the authorization
  await page.goto(`/${slug}/intelligence/settings`);
  await page.getByLabel("Nhà cung cấp AI").selectOption("local");
  await page.getByRole("button", { name: "Lưu cấu hình" }).click();
  await expectToast(page, /Đã chuyển về bộ phân tích nội bộ/);
  await expect(page.getByText("Gửi dữ liệu ra ngoài", { exact: true }).locator("..")).toContainText("Không");
});
