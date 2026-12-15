import { expect, test } from "@playwright/test";
import { createOrg, signUp, uniqueEmail } from "./helpers";

// Every Phase 2 page renders on the demo organisation, shows live numbers
// computed from the seeded ledger and labels demo/estimate data honestly.
test("phase 2: demo organisation pages render with live data", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await signUp(page, "Người Xem Mẫu", uniqueEmail("demo2"));
  await createOrg(page, "Công ty Xem mẫu");
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Tạo tổ chức dữ liệu mẫu" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  const slug = new URL(page.url()).pathname.split("/")[1];

  // dashboard: live economic tiles, not placeholders
  const imbalance = page.getByRole("group", { name: "Mất cân đối tồn kho", exact: true }).locator("p.text-2xl");
  await expect(imbalance).toHaveText(/^\d+$/);
  await expect(page.getByRole("group", { name: "Công nợ phải thu", exact: true })).toContainText(/tr|tỷ/);

  const pages: [string, RegExp][] = [
    ["data/transactions", /Dữ liệu kinh doanh/],
    ["data/products", /Dữ liệu kinh doanh/],
    ["data/suppliers", /Dữ liệu kinh doanh/],
    ["data/customers", /Dữ liệu kinh doanh/],
    ["data/warehouses", /Dữ liệu kinh doanh/],
    ["data/inventory", /Dữ liệu kinh doanh/],
    ["data/financials", /Dữ liệu kinh doanh/],
    ["market", /Thị trường & Cân bằng/],
    ["timing", /Tích lũy & Thời điểm/],
    ["decongestion/bottlenecks", /Khơi thông & Tối ưu/],
    ["decongestion/signals", /Khơi thông & Tối ưu/],
    ["decongestion/rebalancing", /Khơi thông & Tối ưu/],
    ["organization/processes", /Tổ chức & Trách nhiệm/],
    ["organization/kpis", /Tổ chức & Trách nhiệm/],
    ["resources", /Nguồn lực chiến lược/],
  ];
  for (const [href, heading] of pages) {
    await page.goto(`/${slug}/${href}`);
    await expect(page.getByRole("heading", { level: 1, name: heading }), href).toBeVisible();
    await expect(page.getByText("Không tải được trang này"), href).toHaveCount(0);
    await expect(page.getByText(/Bạn đang xem dữ liệu mẫu/), `${href} labels demo data`).toBeVisible();
  }

  // timing: CCC is computed from the ledger
  await page.goto(`/${slug}/timing`);
  await expect(page.getByRole("group", { name: "Chu kỳ chuyển đổi tiền (CCC)" }).locator("p.text-2xl")).toHaveText(/\d/);

  // transactions list shows both actual and estimate/forecast rows
  await page.goto(`/${slug}/data/transactions?basis=estimate`);
  await expect(page.getByText("Ước tính").first()).toBeVisible();

  // a process detail shows the RACI matrix
  await page.goto(`/${slug}/organization/processes`);
  await page.locator(`a[href^="/${slug}/organization/processes/"]`).first().click();
  await expect(page.getByText("RACI").first()).toBeVisible();

  expect(errors, "no client-side exceptions").toEqual([]);
});
