import type { Metadata } from "next";
import { SignupForm } from "../auth-forms";

export const metadata: Metadata = { title: "Đăng ký" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Tạo tài khoản</h1>
      <p className="mb-6 text-sm text-muted-foreground">Create account</p>
      <SignupForm />
    </>
  );
}
