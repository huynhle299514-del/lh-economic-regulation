import { expect, test, type Page } from "@playwright/test";
import { createOrg, dialog, expectToast, selectByText, signUp, uniqueEmail } from "./helpers";

// Phase 2 workflow on a fresh (non-demo) organisation:
// master data → purchase & sale → ledger-based inventory, margin and CCC →
// estimates kept apart → bottleneck and data signal become findings →
// rebalancing recommendation → live dashboard tiles.
test.describe.configure({ mode: "serial" });

let page: Page;
let slug = "";

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.close();
});

const tile = (name: string) => page.getByRole("group", { name, exact: true }).locator("p.text-2xl");

async function addResource(name: string, group: string) {
  await page.goto(`/${slug}/resources`);
  await page.getByRole("button", { name: "Đăng ký nguồn lực" }).first().click();
  const d = await dialog(page);
  await d.getByLabel("Tên nguồn lực").fill(name);
  await d.getByLabel("Nhóm nguồn lực").selectOption(group);
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/resources/[0-9a-f-]{36}$`));
}

test("empty organisation shows honest 'not available' economics", async () => {
  await signUp(page, "Kế Toán E2E", uniqueEmail("phase2"));
  slug = await createOrg(page, "Công ty Vật liệu E2E");
  await expect(page.getByRole("group", { name: "Mất cân đối tồn kho", exact: true })).toContainText("Chưa có dữ liệu");
  await page.goto(`/${slug}/market`);
  await expect(page.getByText("Chưa có dữ liệu mua bán và tồn kho")).toBeVisible();
  await page.goto(`/${slug}/timing`);
  await expect(page.getByText("Chưa có dữ liệu để tính vốn lưu động")).toBeVisible();
});

test("master data: resources, warehouse, supplier, customer, product", async () => {
  await addResource("Kho hàng chính", "inventory");
  await addResource("Vốn lưu động", "cash");

  await page.goto(`/${slug}/data/warehouses`);
  await page.getByRole("button", { name: "Thêm kho" }).first().click();
  let d = await dialog(page);
  await d.getByLabel("Tên kho").fill("Kho Bình Dương");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, /Đã thêm kho/);

  await page.goto(`/${slug}/data/suppliers`);
  await page.getByRole("button", { name: "Thêm nhà cung cấp" }).first().click();
  d = await dialog(page);
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(d.getByText("Nhập tên.")).toBeVisible(); // validation
  await d.getByLabel("Tên nhà cung cấp").fill("Xi măng Hà Tiên E2E");
  await d.getByLabel("Điều khoản thanh toán (ngày)").fill("30");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm nhà cung cấp.");

  await page.goto(`/${slug}/data/customers`);
  await page.getByRole("button", { name: "Thêm khách hàng" }).first().click();
  d = await dialog(page);
  await d.getByLabel("Tên khách hàng").fill("Nhà thầu Bình An E2E");
  await d.getByLabel("Thời hạn công nợ (ngày)").fill("45");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm khách hàng.");

  await page.goto(`/${slug}/data/products`);
  await page.getByRole("button", { name: "Thêm sản phẩm" }).first().click();
  d = await dialog(page);
  await d.getByLabel("Tên sản phẩm").fill("Xi măng PCB40 E2E");
  await d.getByLabel("Mã hàng (SKU)").fill("XM40");
  await d.getByLabel("Đơn vị tính").fill("bao");
  await d.getByLabel("Giá bán niêm yết (VND)").fill("100.000");
  await d.getByLabel("Điểm đặt hàng lại").fill("200");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, /Đã thêm sản phẩm/);
  await expect(page.getByRole("cell", { name: /Xi măng PCB40 E2E/ }).first()).toBeVisible();
});

async function newTxn(type: "purchase" | "sale", party: string, qty: string, price: string, basis?: "estimate") {
  await page.goto(`/${slug}/data/transactions/new?type=${type}`);
  await selectByText(page.getByLabel(type === "purchase" ? "Nhà cung cấp" : "Khách hàng"), new RegExp(party));
  await selectByText(page.getByLabel("Sản phẩm dòng 1"), /XM40/);
  await expect(page.getByLabel("Kho dòng 1")).toHaveValue(/[0-9a-f-]{36}/); // single warehouse is preselected
  await page.getByLabel("Số lượng dòng 1").fill(qty);
  await page.getByLabel("Đơn giá dòng 1").fill(price);
  if (basis) await page.getByRole("combobox", { name: "Tính chất", exact: true }).selectOption(basis);
  await page.getByRole("button", { name: type === "purchase" ? "Lưu phiếu mua hàng" : "Lưu đơn bán hàng" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/data/transactions/[0-9a-f-]{36}$`));
}

test("purchase and sale update the inventory ledger", async () => {
  await newTxn("purchase", "Hà Tiên", "300", "80.000");
  await expect(page.getByText("24.000.000").first()).toBeVisible();
  await expect(page.getByText(/^MH-/).first()).toBeVisible();

  await newTxn("sale", "Bình An", "150", "100.000");
  await expect(page.getByText("15.000.000").first()).toBeVisible();

  // an estimate purchase must not touch stock or metrics
  await newTxn("purchase", "Hà Tiên", "1.000", "80.000", "estimate");
  await expect(page.getByText("Ước tính").first()).toBeVisible();

  await page.goto(`/${slug}/data/inventory`);
  const row = page.getByRole("row", { name: /XM40/ }).first();
  await expect(row).toContainText("150"); // 300 in − 150 out, estimate ignored
  await expect(row).toContainText("12.000.000"); // 150 × 80.000 moving average
});

test("market and timing compute margins and CCC from actual transactions", async () => {
  await page.goto(`/${slug}/market`);
  await expect(page.getByRole("heading", { level: 1, name: /Thị trường & Cân bằng/ })).toBeVisible();
  // gross margin (15M − 12M) / 15M = 20%
  await expect(tile("Biên lãi gộp")).toHaveText(/^20(,0)?\s?%$/);
  await expect(tile("Giá trị tồn kho")).toHaveText("12 tr");
  await expect(tile("Mặt hàng thiếu")).toHaveText("1");

  await page.goto(`/${slug}/timing`);
  // 90-day window: COGS 12M, inventory 12M, receivables 15M of 15M revenue, payables 24M
  await expect(tile("Số ngày tồn kho (DIO)")).toHaveText("90 ngày");
  await expect(tile("Số ngày thu tiền (DSO)")).toHaveText("90 ngày");
  await expect(tile("Số ngày trả tiền (DPO)")).toHaveText("180 ngày");
  await expect(tile("Chu kỳ chuyển đổi tiền (CCC)")).toHaveText("0 ngày");
  // the 80M estimate purchase is reported separately, never mixed into actual figures
  await expect(page.getByText("Chưa tính các giao dịch")).toContainText("80.000.000");
});

test("a data signal becomes an evidence-backed finding", async () => {
  await page.goto(`/${slug}/decongestion/signals`);
  // stock 150 is below the reorder point of 200 → shortage signal
  const signal = page.locator("[id^='shortage']").first();
  await expect(signal).toContainText("Xi măng PCB40 E2E");
  await signal.getByRole("button", { name: "Ghi nhận thành phát hiện" }).click();
  await expectToast(page, /Đã tạo phát hiện \(giả thuyết\)/);
  await expect(signal.getByRole("link", { name: "Xem phát hiện" })).toBeVisible();
  await signal.getByRole("link", { name: "Xem phát hiện" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/findings/[0-9a-f-]{36}$`));
  await expect(page.getByText("Giả thuyết").first()).toBeVisible();
  await expect(page.getByText(/BC-/).first()).toBeVisible(); // linked evidence
});

test("a bottleneck is registered and pushed into the evidence chain", async () => {
  await page.goto(`/${slug}/decongestion/bottlenecks`);
  await page.getByRole("button", { name: "Đăng ký điểm nghẽn" }).first().click();
  const d = await dialog(page);
  await d.getByLabel("Điểm nghẽn").fill("Chờ duyệt chiết khấu đơn lớn");
  await d.getByLabel("Mức độ nghiêm trọng").selectOption("4");
  await d.getByLabel("Số việc / đơn đang chờ").fill("12");
  await d.getByLabel("Chậm trung bình (ngày)").fill("2,5");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByRole("cell", { name: /Chờ duyệt chiết khấu đơn lớn/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Đưa vào chuỗi" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/findings/[0-9a-f-]{36}$`));
  await expect(page.getByRole("heading", { level: 1, name: /Chờ duyệt chiết khấu đơn lớn/ })).toBeVisible();
  // back on the list, the bottleneck now links to its finding
  await page.goto(`/${slug}/decongestion/bottlenecks`);
  await expect(page.getByRole("button", { name: "Đưa vào chuỗi" })).toHaveCount(0);
});

test("rebalancing recommendation moves a resource from surplus to shortage", async () => {
  await page.goto(`/${slug}/decongestion/rebalancing`);
  await page.getByRole("link", { name: "Đề xuất tái cân bằng" }).first().click();
  await expect(page).toHaveURL(/recommendations\/new\?kind=rebalancing/);
  await page.getByText(/Thiếu hàng|Xi măng PCB40 E2E/).first().click(); // pick the shortage finding
  await page.getByRole("textbox", { name: "Khuyến nghị", exact: true }).fill("Chuyển vốn từ hàng chậm sang nhập bổ sung xi măng");
  await page.getByLabel("Hành động cụ thể").fill("Nhập thêm 100 bao trong tuần này.");
  await selectByText(page.getByLabel("Chuyển nguồn lực từ (đang ứ đọng)"), /Vốn lưu động/);
  await selectByText(page.getByLabel("Sang (nơi đang thiếu)"), /Kho hàng chính/);
  await page.getByLabel("Giá trị dự kiến chuyển / giải phóng (VND)").fill("8.000.000");
  await page.getByLabel("Giá trị này là").selectOption("estimate");
  await page.getByRole("button", { name: "Lưu khuyến nghị" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/recommendations/[0-9a-f-]{36}$`));
  await expect(page.getByText("Vốn lưu động").first()).toBeVisible();
  await expect(page.getByText("Kho hàng chính").first()).toBeVisible();
  await expect(page.getByText(/8\.000\.000/).first()).toBeVisible();

  await page.goto(`/${slug}/decongestion/rebalancing`);
  await expect(page.getByText("Chuyển vốn từ hàng chậm sang nhập bổ sung xi măng")).toBeVisible();
});

test("accountability: process with one Accountable, and a KPI off target raises a signal", async () => {
  await page.goto(`/${slug}/organization`);
  await page.getByRole("button", { name: "Thêm nhân sự" }).click();
  let d = await dialog(page);
  await d.getByLabel("Họ và tên").fill("Lê Văn Kho");
  await d.getByLabel("Chức danh").fill("Thủ kho");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm nhân sự.");

  await page.goto(`/${slug}/organization/processes`);
  await page.getByRole("button", { name: "Thêm quy trình" }).first().click();
  d = await dialog(page);
  await d.getByLabel("Tên quy trình").fill("Nhập kho và kiểm hàng");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/organization/processes/[0-9a-f-]{36}$`));

  await page.getByRole("button", { name: "Thêm bước" }).click();
  d = await dialog(page);
  await d.getByLabel("Tên bước").fill("Đối chiếu phiếu giao hàng");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đối chiếu phiếu giao hàng").first()).toBeVisible();

  await page.getByRole("button", { name: "Gán trách nhiệm" }).click();
  d = await dialog(page);
  await selectByText(d.getByLabel("Nhân sự"), /Lê Văn Kho/);
  await d.getByLabel("Vai trò").selectOption("A");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã gán trách nhiệm.");

  // a second Accountable for the same scope is refused
  await page.getByRole("button", { name: "Gán trách nhiệm" }).click();
  d = await dialog(page);
  await selectByText(d.getByLabel("Nhân sự"), /Lê Văn Kho/);
  await d.getByLabel("Vai trò").selectOption("A");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expect(d.getByText(/Accountable|chịu trách nhiệm cuối|đã có/i).first()).toBeVisible();
  await d.getByRole("button", { name: "Hủy" }).click();

  await page.goto(`/${slug}/organization/kpis`);
  await page.getByRole("button", { name: "Thêm chỉ số" }).first().click();
  d = await dialog(page);
  await d.getByLabel("Tên chỉ số").fill("Thời gian nhập kho");
  await d.getByLabel("Đơn vị").fill("ngày");
  await d.getByLabel("Chiều tốt").selectOption("lower_better");
  await d.getByLabel("Mục tiêu").fill("2");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã thêm chỉ số.");

  await page.getByRole("button", { name: "Ghi giá trị Thời gian nhập kho" }).click();
  d = await dialog(page);
  await d.getByLabel("Từ ngày").fill("2026-11-01");
  await d.getByLabel("Giá trị (ngày)").fill("5");
  await d.getByRole("button", { name: "Lưu" }).click();
  await expectToast(page, "Đã ghi nhận giá trị chỉ số.");

  await page.goto(`/${slug}/decongestion/signals`);
  await expect(page.locator("[id^='kpi_off_target']").first()).toContainText("Thời gian nhập kho");
});

test("dashboard tiles are computed from the stored data", async () => {
  await page.goto(`/${slug}/overview`);
  await expect(tile("Mất cân đối tồn kho")).toHaveText("1");
  await expect(tile("Công nợ phải thu")).toHaveText(/15(,0)?\s?tr/);
});
