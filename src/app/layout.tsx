import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "LH · Hệ thống Điều tiết Kinh tế", template: "%s · LH Điều tiết Kinh tế" },
  description: "Quản trị và điều tiết nguồn lực cho doanh nghiệp vừa và nhỏ dựa trên bằng chứng.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={inter.variable}>
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
