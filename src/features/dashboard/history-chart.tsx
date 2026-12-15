"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { week: string; findings_new: number; findings_resolved: number; evidence_new: number; decisions_new: number };

export function HistoryChart({ data }: { data: Row[] }) {
  const rows = data.map((r) => ({
    ...r,
    label: new Date(r.week + "T00:00:00+07:00").toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }),
  }));
  return (
    <div className="h-64 w-full" role="img" aria-label="Biểu đồ hoạt động 12 tuần gần nhất">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e7ed" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5b6474" }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5b6474" }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#e3e7ed" }}
            labelFormatter={(l) => `Tuần bắt đầu ${l}`}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="findings_new" name="Phát hiện mới" fill="#b45309" radius={[3, 3, 0, 0]} />
          <Bar dataKey="findings_resolved" name="Đã kiểm chứng/đóng" fill="#15803d" radius={[3, 3, 0, 0]} />
          <Bar dataKey="evidence_new" name="Bằng chứng mới" fill="#1e3a5f" radius={[3, 3, 0, 0]} />
          <Bar dataKey="decisions_new" name="Quyết định mới" fill="#64748b" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
