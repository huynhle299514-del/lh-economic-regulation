"use client";

import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from "@xyflow/react";

export type GraphResource = {
  id: string;
  code: string;
  name: string;
  category: string;
  stage: string;
  importance: number;
  status: string;
};
export type GraphEdge = { id: string; from: string; to: string; type: string; strength: number; single: boolean; typeLabel: string };

const STAGES = [
  { key: "input", vi: "Nguồn lực đầu vào" },
  { key: "operations", vi: "Vận hành" },
  { key: "distribution", vi: "Phân phối" },
  { key: "cash", vi: "Dòng tiền" },
];

export function DependencyGraph({ slug, resources, edges }: { slug: string; resources: GraphResource[]; edges: GraphEdge[] }) {
  const router = useRouter();
  const { nodes, flowEdges } = useMemo(() => {
    const colW = 300;
    const rowH = 92;
    const counters: Record<string, number> = {};
    const nodes: Node[] = STAGES.map((s, i) => ({
      id: `stage-${s.key}`,
      position: { x: i * colW, y: -60 },
      data: { label: s.vi },
      selectable: false,
      draggable: false,
      style: { background: "transparent", border: "none", fontSize: 12, fontWeight: 600, color: "#5b6474", width: 240 },
    }));
    for (const r of resources) {
      const col = Math.max(0, STAGES.findIndex((s) => s.key === r.stage));
      const row = (counters[r.stage] = (counters[r.stage] ?? -1) + 1);
      const critical = r.importance >= 4;
      nodes.push({
        id: r.id,
        position: { x: col * colW, y: row * rowH },
        data: {
          label: (
            <div className="text-left">
              <div className="font-mono text-[10px] opacity-60">{r.code}</div>
              <div className="text-xs font-medium leading-snug">{r.name}</div>
            </div>
          ),
        },
        style: {
          width: 240,
          borderRadius: 8,
          padding: 8,
          border: `1.5px solid ${r.status === "at_risk" ? "#b45309" : critical ? "#1e3a5f" : "#d5dbe3"}`,
          background: r.status === "at_risk" ? "#fffbeb" : "#fff",
          cursor: "pointer",
        },
      });
    }
    const flowEdges: Edge[] = edges.map((e) => ({
      id: e.id,
      source: e.from,
      target: e.to,
      label: e.single ? `${e.typeLabel} · điểm lỗi đơn` : e.typeLabel,
      labelStyle: { fontSize: 10, fill: e.single ? "#b42318" : "#5b6474" },
      style: { stroke: e.single ? "#b42318" : "#94a3b8", strokeWidth: 0.6 + e.strength * 0.4 },
      markerEnd: { type: MarkerType.ArrowClosed, color: e.single ? "#b42318" : "#94a3b8" },
      animated: e.single,
    }));
    return { nodes, flowEdges };
  }, [resources, edges]);

  return (
    <div className="h-[70vh] min-h-[420px] w-full rounded-lg border bg-card">
      <ReactFlow
        nodes={nodes}
        edges={flowEdges}
        fitView
        nodesConnectable={false}
        onNodeClick={(_, n) => {
          if (!n.id.startsWith("stage-")) router.push(`/${slug}/resources/${n.id}`);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} color="#e3e7ed" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
