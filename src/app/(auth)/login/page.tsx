import type { Metadata } from "next";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">Đăng nhập</h1>
      <p className="mb-6 text-sm text-muted-foreground">Sign in</p>
      {sp.error && (
        <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          Liên kết xác nhận không hợp lệ hoặc đã hết hạn.
        </p>
      )}
      <LoginForm next={sp.next} />
    </>
  );
}
