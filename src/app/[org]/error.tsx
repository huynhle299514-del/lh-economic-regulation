"use client";

import { Button } from "@/components/ui/button";

export default function OrgError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h2 className="font-semibold text-red-900">Không tải được trang này</h2>
      <p className="mt-1 text-sm text-red-800">
        Đã xảy ra lỗi khi đọc dữ liệu. Vui lòng thử lại; nếu lỗi lặp lại, hãy báo cho quản trị viên.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-red-700">Mã lỗi: {error.digest}</p>}
      <Button className="mt-4" variant="outline" onClick={reset}>
        Thử lại
      </Button>
    </div>
  );
}
