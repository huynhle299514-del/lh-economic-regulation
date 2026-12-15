"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, success, zodFail, type ActionState } from "@/lib/actions";

const email = z.string().trim().toLowerCase().email("Email không hợp lệ.");
const password = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự.");

function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email, password: z.string().min(1, "Nhập mật khẩu.") }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return fail(
      error.code === "email_not_confirmed"
        ? "Email chưa được xác nhận. Vui lòng mở thư xác nhận trong hộp thư."
        : "Email hoặc mật khẩu không đúng.",
      fd,
    );
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      full_name: z.string().trim().min(2, "Nhập họ tên (ít nhất 2 ký tự).").max(120),
      email,
      password,
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name }, emailRedirectTo: `${site}/auth/confirm?next=/onboarding` },
  });
  if (error) {
    if (error.code === "user_already_exists") return fail("Email này đã được đăng ký. Hãy đăng nhập.", fd);
    if (error.code === "weak_password") return fail("Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự.", fd);
    return fail("Không thể đăng ký lúc này. Vui lòng thử lại.", fd);
  }
  if (!data.session) {
    return success("Đã gửi thư xác nhận. Vui lòng mở email và bấm vào liên kết để kích hoạt tài khoản.");
  }
  redirect("/onboarding");
}

export async function requestPasswordReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${site}/auth/confirm?next=/account/password`,
  });
  // Same answer whether or not the email exists, to avoid account enumeration.
  return success("Nếu email tồn tại, chúng tôi đã gửi liên kết đặt lại mật khẩu.");
}

export async function updatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { message: "Mật khẩu nhập lại không khớp.", path: ["confirm"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail("Không thể đổi mật khẩu. Liên kết có thể đã hết hạn.");
  return success("Đã cập nhật mật khẩu.");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
