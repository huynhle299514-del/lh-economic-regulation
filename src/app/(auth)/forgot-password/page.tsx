import type { Metadata } from "next";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Quên mật khẩu</h1>
      <p className="mb-6 text-sm text-muted-foreground">Chúng tôi sẽ gửi liên kết đặt lại mật khẩu qua email.</p>
      <ForgotForm />
    </>
  );
}
