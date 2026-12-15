"use client";

import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { fontSize: 11, fill: "#5b6474" };
const millions = (v: number) => (Math.abs(v) >= 1e9 ? `${(v / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ` : `${Math.round(v / 1e6)} tr`);
const vnd = (v: unknown) => `${Number(v).toLocaleString("vi-VN", { maximumFractionDigits: 0 })} ₫`;

export type FlowRow = { month: string; revenue: number; cogs: number; gross_margin: number; purchases: number };

export function FlowsChart({ data }: { data: FlowRow[] }) {
  const rows = data.map((r) => ({
    ...r,
    label: new Date(r.month + "T00:00:00+07:00").toLocaleDateString("vi-VN", { month: "2-digit", year: "2-digit" }),
  }));
  return (
    <div className="h-72 w-full" role="img" aria-label="Biểu đồ doanh thu, mua hàng và lãi gộp theo tháng (số thực tế)">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e7ed" />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={millions} tick={axis} tickLine={false} axisLine={false} width={56} />
          <Tooltip formatter={vnd} contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#e3e7ed" }} labelFormatter={(l) => `Tháng ${l}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Doanh thu" fill="#1e3a5f" radius={[3, 3, 0, 0]} />
          <Bar dataKey="purchases" name="Mua hàng" fill="#94a3b8" radius={[3, 3, 0, 0]} />
          <Line dataKey="gross_margin" name="Lãi gộp" stroke="#15803d" strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AgingChart({ data }: { data: { bucket: string; value: number }[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Giá trị tồn kho theo tuổi hàng">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e7ed" />
          <XAxis dataKey="bucket" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={millions} tick={axis} tickLine={false} axisLine={false} width={56} />
          <Tooltip formatter={vnd} contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#e3e7ed" }} />
          <Bar dataKey="value" name="Giá trị tồn" fill="#b45309" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
