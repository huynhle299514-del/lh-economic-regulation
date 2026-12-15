"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/forms";
import { requestPasswordReset, signIn, signUp, updatePassword } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={signIn} refresh={false}>
      <input type="hidden" name="next" value={next ?? "/"} />
      <TextField name="email" label="Email" type="email" required placeholder="ban@congty.vn" />
      <TextField name="password" label="Mật khẩu" type="password" required />
      <SubmitButton className="w-full">Đăng nhập</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href="/signup" className="text-primary hover:underline">
          Tạo tài khoản
        </Link>
        <Link href="/forgot-password" className="text-muted-foreground hover:underline">
          Quên mật khẩu?
        </Link>
      </div>
    </ActionForm>
  );
}

export function SignupForm() {
  const [sent, setSent] = useState<string | null>(null);
  if (sent) return <p className="rounded-md border bg-card p-4 text-sm">{sent}</p>;
  return (
    <ActionForm action={signUp} refresh={false} onSuccess={(s) => setSent(s.message ?? "")}>
      <TextField name="full_name" label="Họ và tên" required />
      <TextField name="email" label="Email" type="email" required />
      <TextField name="password" label="Mật khẩu" type="password" required hint="Ít nhất 8 ký tự." />
      <SubmitButton className="w-full">Đăng ký</SubmitButton>
      <p className="text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/login" className="text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </ActionForm>
  );
}

export function ForgotForm() {
  return (
    <ActionForm action={requestPasswordReset} refresh={false} resetOnSuccess>
      <TextField name="email" label="Email" type="email" required />
      <SubmitButton className="w-full">Gửi liên kết đặt lại</SubmitButton>
      <Link href="/login" className="text-sm text-primary hover:underline">
        Quay lại đăng nhập
      </Link>
    </ActionForm>
  );
}

export function NewPasswordForm() {
  return (
    <ActionForm action={updatePassword} refresh={false} resetOnSuccess>
      <TextField name="password" label="Mật khẩu mới" type="password" required hint="Ít nhất 8 ký tự." />
      <TextField name="confirm" label="Nhập lại mật khẩu" type="password" required />
      <SubmitButton className="w-full">Cập nhật mật khẩu</SubmitButton>
      <Link href="/" className="text-sm text-primary hover:underline">
        Về trang chính
      </Link>
    </ActionForm>
  );
}
