import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { expect, test, type Page } from "@playwright/test";
import { createOrg, dialog, expectToast, selectByText, signUp, uniqueEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
let slug = "";
let resourceUrl = "";
let findingUrl = "";
let decisionUrl = "";

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.close();
});

test("sign up and create an organization", async () => {
  await signUp(page, "Nguyễn Văn E2E", uniqueEmail("owner"));
  slug = await createOrg(page, "Công ty E2E Kiểm thử");
  await expect(page.getByRole("heading", { name: /Tổng quan/ })).toBeVisible();
  // dashboard reflects an empty organization, with honest "not available" tiles
  await expect(page.getByText("Bắt đầu bằng việc đăng ký nguồn lực quan trọng")).toBeVisible();
  await expect(page.getByText("Chưa có dữ liệu").first()).toBeVisible();
});

test("department and employee CRUD", async () => {
  await page.goto(`/${slug}/organization`);
  await page.getByRole("button", { name: "Thêm phòng ban" }).click();
  let d = await dialog(page);
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(d.getByText("Nhập tên phòng ban.")).toBeVisible(); // validation
  await d.getByLabel("Tên phòng ban").fill("Phòng Mua hàng");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm phòng ban.");
  await expect(page.getByRole("cell", { name: "Phòng Mua hàng", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Thêm nhân sự" }).click();
  d = await dialog(page);
  await d.getByLabel("Họ và tên").fill("Trần Thị Mua");
  await d.getByLabel("Chức danh").fill("Trưởng phòng Mua hàng");
  await d.getByLabel("Phòng ban").selectOption({ label: "Phòng Mua hàng" });
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm nhân sự.");

  // edit the employee
  await page.getByRole("button", { name: "Sửa Trần Thị Mua" }).click();
  d = await dialog(page);
  await d.getByLabel("Chức danh").fill("Trưởng phòng Mua hàng (cập nhật)");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã cập nhật nhân sự.");
  await expect(page.getByText("Trưởng phòng Mua hàng (cập nhật)")).toBeVisible();
});

test("resource registry CRUD and dependencies", async () => {
  await page.goto(`/${slug}/resources`);
  await expect(page.getByText("Chưa có nguồn lực nào")).toBeVisible();
  await page.getByRole("button", { name: "Đăng ký nguồn lực" }).first().click();
  let d = await dialog(page);
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(d.getByText("Nhập tên nguồn lực.")).toBeVisible();
  await d.getByLabel("Tên nguồn lực").fill("Nhà máy Xi măng A");
  await d.getByLabel("Nhóm nguồn lực").selectOption("supplier");
  await d.getByLabel("Người phụ trách").selectOption({ label: "Trần Thị Mua — Trưởng phòng Mua hàng (cập nhật)" });
  await d.getByLabel("Mức độ quan trọng").selectOption("5");
  await d.getByLabel("Mức độ phụ thuộc").selectOption("5");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/resources/[0-9a-f-]{36}$`));
  resourceUrl = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { name: /Nhà máy Xi măng A/ })).toBeVisible();

  // edit
  await page.getByRole("button", { name: "Sửa" }).click();
  d = await dialog(page);
  await d.getByLabel("Trạng thái hiện tại").selectOption("at_risk");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã cập nhật nguồn lực.");
  await expect(page.getByText("Có rủi ro").first()).toBeVisible();

  // second resource
  await page.goto(`/${slug}/resources`);
  await page.getByRole("button", { name: "Đăng ký nguồn lực" }).first().click();
  d = await dialog(page);
  await d.getByLabel("Tên nguồn lực").fill("Hợp đồng nhà thầu lớn");
  await d.getByLabel("Nhóm nguồn lực").selectOption("customer");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page).toHaveURL(/\/resources\/[0-9a-f-]{36}$/);

  // dependency: contract depends on cement plant, single point of failure
  await page.getByRole("button", { name: "Thêm phụ thuộc" }).click();
  d = await dialog(page);
  await selectByText(d.getByLabel("Phụ thuộc vào (B)"), /Nhà máy Xi măng A/);
  await d.getByLabel(/Điểm lỗi đơn/).check();
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã ghi nhận quan hệ phụ thuộc.");
  await expect(page.getByText("Điểm lỗi đơn").first()).toBeVisible();

  // self-dependency is rejected by validation
  await page.getByRole("button", { name: "Thêm phụ thuộc" }).click();
  d = await dialog(page);
  await selectByText(d.getByLabel("Phụ thuộc vào (B)"), /Hợp đồng nhà thầu lớn/);
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(d.getByText("Một nguồn lực không thể phụ thuộc vào chính nó.")).toBeVisible();
  await d.getByRole("button", { name: "Hủy" }).click();

  await page.goto(`/${slug}/resources/graph`);
  await expect(page.locator(".react-flow__node").filter({ hasText: "Nhà máy Xi măng A" })).toBeVisible();
});

test("Resource → Finding → Evidence → Recommendation → Decision → Outcome", async () => {
  // Finding from the resource page (hypothesis, no evidence yet)
  await page.goto(resourceUrl);
  await page.getByRole("link", { name: "Ghi nhận rủi ro mới" }).click();
  await expect(page.getByRole("heading", { name: /Ghi nhận phát hiện/ })).toBeVisible();
  await page.getByRole("textbox", { name: "Phát hiện", exact: true }).fill("Phụ thuộc tập trung vào một nhà cung cấp xi măng");
  await page.getByLabel("Loại phát hiện").selectOption("concentration");
  await page.getByLabel("Mức độ nghiêm trọng").selectOption("5");
  // a fact without evidence is refused
  await page.getByLabel("Mức độ khẳng định").selectOption("fact");
  await page.getByRole("button", { name: "Lưu phát hiện" }).click();
  await expect(page.getByText("Một 'Sự thật' cần ít nhất 1 bằng chứng đã xác minh.").first()).toBeVisible();
  await page.getByLabel("Mức độ khẳng định").selectOption("hypothesis");
  await page.getByRole("button", { name: "Lưu phát hiện" }).click();
  await expect(page).toHaveURL(/\/findings\/[0-9a-f-]{36}$/);
  findingUrl = new URL(page.url()).pathname;
  await expect(page.getByText("Phát hiện chưa có bằng chứng.")).toBeVisible();

  // moving forward without evidence is blocked by the database rule
  await page.getByRole("button", { name: /Chuyển sang Đã phân tích/ }).click();
  await expectToast(page, /cần ít nhất 1 bằng chứng/);

  // Evidence created from the finding, with a file upload
  await page.getByRole("link", { name: "Thêm bằng chứng mới" }).click();
  await page.getByLabel("Bằng chứng cho thấy điều gì?").fill("Nhà máy A chiếm 72% giá trị xi măng nhập 6 tháng");
  await page.getByLabel("Loại nguồn").selectOption("data_record");
  await page.getByLabel("Nguồn cụ thể").fill("Sổ mua hàng 6 tháng");
  const tmp = path.join(os.tmpdir(), "so-mua-hang.csv");
  fs.writeFileSync(tmp, "thang,gia_tri\n06,1200000000\n07,1300000000\n");
  await page.getByLabel(/Tải tệp lên/).setInputFiles(tmp);
  await page.getByRole("button", { name: "Lưu bằng chứng" }).click();
  await expect(page).toHaveURL(/\/evidence\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: "Tải tệp" })).toBeVisible();
  await expect(page.getByText("Phụ thuộc tập trung vào một nhà cung cấp xi măng")).toBeVisible();

  // Verify the evidence (owner)
  await page.getByRole("button", { name: "Xác minh" }).click();
  const d = await dialog(page);
  await d.getByLabel("Cách xác minh").fill("Đối chiếu với hóa đơn VAT đầu vào.");
  await d.getByRole("button", { name: "Xác minh" }).click();
  await expectToast(page, "Đã cập nhật trạng thái xác minh.");
  await expect(page.getByText("Đã xác minh").first()).toBeVisible();

  // Upgrade the finding to a fact and move it forward
  await page.goto(findingUrl + "/edit");
  await page.getByLabel("Mức độ khẳng định").selectOption("fact");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page).toHaveURL(new RegExp(findingUrl + "$"));
  await expect(page.getByText("Sự thật").first()).toBeVisible();
  await page.getByRole("button", { name: /Chuyển sang Đã phân tích/ }).click();
  await expectToast(page, "Đã chuyển trạng thái.");
  await expect(page.locator('[aria-current="step"]')).toHaveText(/Đã phân tích/);

  // Recommendation from the finding
  await page.getByRole("link", { name: "Đề xuất khuyến nghị" }).click();
  await page.getByRole("textbox", { name: "Khuyến nghị", exact: true }).fill("Đưa nhà cung cấp xi măng thứ hai vào danh sách mua");
  await page.getByLabel("Hành động cụ thể").fill("Đặt thử 15% sản lượng tháng tới.");
  await page.getByLabel("Ưu tiên").selectOption("5");
  await page.getByRole("button", { name: "Lưu khuyến nghị" }).click();
  await expect(page).toHaveURL(/\/recommendations\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Nhà máy A chiếm 72% giá trị xi măng nhập 6 tháng")).toBeVisible(); // traced back to evidence

  // Decision from the recommendation (evidence pre-selected)
  await page.getByRole("link", { name: "Lập quyết định" }).click();
  await page.getByRole("textbox", { name: "Quyết định", exact: true }).fill("Mua thử xi măng từ nhà cung cấp thứ hai");
  await page.getByLabel("Nội dung quyết định").fill("Đặt 15% sản lượng tháng 12 với nhà cung cấp B.");
  await page.getByLabel("Trạng thái").selectOption("decided");
  await page.getByLabel("Ngày quyết định").fill("2026-12-10");
  await page.getByRole("button", { name: "Lưu quyết định" }).click();
  await expect(page).toHaveURL(/\/decisions\/[0-9a-f-]{36}$/);
  decisionUrl = new URL(page.url()).pathname;
  await expect(page.getByText("Đã quyết định").first()).toBeVisible();

  // Outcome: expected vs actual, then verify
  await page.getByRole("button", { name: "Ghi nhận kết quả" }).click();
  const o = await dialog(page);
  await o.getByLabel("Kết quả kỳ vọng").fill("Tỷ trọng nhà máy A giảm còn 60%");
  await o.getByLabel("Kết quả thực tế").fill("Giảm còn 63%");
  await o.getByLabel("Chỉ số đo").fill("Tỷ trọng nhà cung cấp A");
  await o.getByLabel("Đơn vị").fill("%");
  await o.getByLabel("Giá trị kỳ vọng").fill("60");
  await o.getByLabel("Giá trị thực tế").fill("63");
  await o.getByLabel("Ngày đo").fill("2026-12-14");
  await o.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã ghi nhận kết quả.");
  await expect(page.getByText("+3 %")).toBeVisible();
  await page.getByRole("button", { name: "Kiểm chứng" }).click();
  await expectToast(page, "Đã cập nhật kiểm chứng kết quả.");
  await expect(page.getByText("Kết quả đã kiểm chứng")).toBeVisible();
});

test("dashboard reflects stored records", async () => {
  await page.goto(`/${slug}/overview`);
  const tile = (name: string) => page.getByRole("group", { name, exact: true }).locator("p.text-2xl");
  await expect(tile("Tổng nguồn lực")).toHaveText("2");
  await expect(tile("Phụ thuộc trọng yếu")).toHaveText("1");
  await expect(tile("Vấn đề đang mở")).toHaveText("1");
  await expect(page.getByText("Nguồn lực quan trọng là điểm lỗi đơn cho 1 nguồn lực khác")).toBeVisible();
  await expect(page.getByText("Đưa nhà cung cấp xi măng thứ hai vào danh sách mua")).toBeVisible();
});

test("five economic modules and evidence register are navigable", async () => {
  for (const [href, heading] of [
    ["resources", "Nguồn lực chiến lược"],
    ["organization", "Tổ chức & Trách nhiệm"],
    ["market", "Thị trường & Cân bằng"],
    ["timing", "Tích lũy & Thời điểm"],
    ["decongestion", "Khơi thông & Tối ưu"],
    ["evidence", "Thông tin & Bằng chứng"],
    ["decisions", "Quyết định"],
    ["reports", "Báo cáo"],
    ["settings", "Cài đặt"],
  ]) {
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: new RegExp(heading) }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/${href}`));
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(heading) })).toBeVisible();
  }
  await page.goto(`/${slug}/decongestion`);
  await expect(page.getByRole("region", { name: "Đã phân tích" }).getByText("Phụ thuộc tập trung vào một nhà cung cấp xi măng")).toBeVisible();
});

test("delete protection: linked evidence cannot be deleted", async () => {
  await page.goto(`/${slug}/evidence`);
  await page.getByRole("link", { name: "Nhà máy A chiếm 72% giá trị xi măng nhập 6 tháng" }).click();
  await page.getByRole("button", { name: "Xóa" }).click();
  const d = await dialog(page);
  await d.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
  await expectToast(page, /đang được liên kết/);
});

test("another user cannot reach this organization", async ({ browser }) => {
  const other = await browser.newPage();
  await signUp(other, "Người Khác", uniqueEmail("other"));
  await other.goto(`/${slug}/overview`);
  await expect(other.getByText("Không tìm thấy trang hoặc bạn không có quyền truy cập")).toBeVisible();
  await other.goto(decisionUrl);
  await expect(other.getByText("Không tìm thấy trang hoặc bạn không có quyền truy cập")).toBeVisible();
  await other.close();
});

test("demo data lives in a separate, labelled organization", async () => {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Tạo tổ chức dữ liệu mẫu" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Dữ liệu mẫu · Demo data")).toBeVisible();
  await expect(page.getByText(/Bạn đang xem dữ liệu mẫu/)).toBeVisible();
  const demoSlug = new URL(page.url()).pathname.split("/")[1];
  expect(demoSlug).not.toBe(slug);
  await page.goto(`/${slug}/resources`);
  await expect(page.getByText("Nhà máy Xi măng Hòa Phong (mẫu)")).toHaveCount(0);
});
