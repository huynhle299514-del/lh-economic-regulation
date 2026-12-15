import { expect, test } from "@playwright/test";
import { createOrg, signUp, uniqueEmail } from "./helpers";

// Runs on a phone viewport (Pixel 7). Checks that the shell, the menu and the
// demo organisation's main pages are usable without horizontal scrolling.
test("mobile: menu navigation and pages fit the screen", async ({ page }) => {
  await signUp(page, "Người Dùng Di Động", uniqueEmail("mobile"));
  await createOrg(page, "Công ty Di động");
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Tạo tổ chức dữ liệu mẫu" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  const slug = new URL(page.url()).pathname.split("/")[1];

  // desktop sidebar is hidden; the menu button opens the navigation
  await expect(page.getByRole("button", { name: "Mở menu" })).toBeVisible();
  for (const [href, heading] of [
    ["resources", "Nguồn lực chiến lược"],
    ["evidence", "Thông tin & Bằng chứng"],
    ["decongestion", "Khơi thông & Tối ưu"],
    ["market", "Thị trường & Cân bằng"],
    ["timing", "Tích lũy & Thời điểm"],
    ["data", "Dữ liệu kinh doanh"],
    ["decisions", "Quyết định"],
    ["intelligence", "Phân tích AI"],
    ["overview", "Tổng quan"],
  ]) {
    await page.getByRole("button", { name: "Mở menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: new RegExp(heading) }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/${href}`));
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(heading) })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${href} should not scroll sideways`).toBeLessThanOrEqual(1);
  }

  // the demo data is visible and labelled on a phone too
  await expect(page.getByText(/Bạn đang xem dữ liệu mẫu/)).toBeVisible();
});
