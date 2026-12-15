import { expect, type Page } from "@playwright/test";

export const PASSWORD = "Test-password-123";

export function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@e2e.local`;
}

export async function signUp(page: Page, name: string, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Họ và tên").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
}

export async function createOrg(page: Page, name: string) {
  await page.getByLabel("Tên doanh nghiệp").fill(name);
  await page.getByRole("button", { name: "Tạo tổ chức", exact: true }).click();
  await expect(page).toHaveURL(/\/overview$/);
  return new URL(page.url()).pathname.split("/")[1];
}

export async function dialog(page: Page) {
  const d = page.getByRole("dialog");
  await expect(d).toBeVisible();
  return d;
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
}

/** Select the first <option> whose text matches a pattern. */
export async function selectByText(select: import("@playwright/test").Locator, pattern: RegExp) {
  const value = await select.evaluate((el, src) => {
    const re = new RegExp(src);
    const opt = Array.from((el as HTMLSelectElement).options).find((o) => re.test(o.text));
    if (!opt) throw new Error(`No option matches ${src}`);
    return opt.value;
  }, pattern.source);
  await select.selectOption(value);
}
