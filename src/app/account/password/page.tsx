import type { Metadata } from "next";
import { NewPasswordForm } from "../../(auth)/auth-forms";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

export default function PasswordPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border bg-card p-6">
        <h1 className="mb-4 text-xl font-semibold">Đặt mật khẩu mới</h1>
        <NewPasswordForm />
      </div>
    </main>
  );
}
