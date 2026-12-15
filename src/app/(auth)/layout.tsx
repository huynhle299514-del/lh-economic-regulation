export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-400">LH Services</p>
          <p className="mt-2 text-2xl font-semibold text-white">Hệ thống Điều tiết Kinh tế</p>
          <p className="text-sm text-slate-400">Economic Regulation System</p>
        </div>
        <blockquote className="max-w-md text-sm leading-relaxed text-slate-300">
          Doanh nghiệp không trở nên hiệu quả chỉ nhờ tích lũy thêm nguồn lực. Doanh nghiệp hiệu quả khi hiểu, tổ chức, lưu
          thông và điều tiết được những nguồn lực mình đang có.
          <footer className="mt-3 text-xs text-slate-500">Quản Trọng × Quản trị nguồn lực SME</footer>
        </blockquote>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
