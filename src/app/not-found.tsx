import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-2 p-6 text-center">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="text-lg font-semibold">Không tìm thấy trang hoặc bạn không có quyền truy cập</h1>
      <Link href="/" className="text-sm text-primary hover:underline">
        Về trang chính
      </Link>
    </main>
  );
}
