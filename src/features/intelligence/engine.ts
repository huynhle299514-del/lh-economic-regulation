import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { DocInput } from "./documents";
import { selectProvider, type AiSettingsRow } from "./providers";
import type { AIProvider } from "./providers/types";
import { PROMPT_VERSION, type Analysis, type Candidate } from "./types";
import { checkCandidate } from "./validate";

type DB = SupabaseClient<Database>;

export type AnalysisStats = {
  candidates: number;
  created: number;
  repeated: number;
  dropped_claims: number;
  dropped_candidates: number;
  error?: string;
  fallback?: "local";
};
export type RunResult = { runId: string; stats: Partial<Record<Analysis, AnalysisStats>>; created: number; note: string | null };

const COMPOSED: Analysis[] = ["recommendation", "report_summary"];

async function loadDocs(sb: DB, orgId: string): Promise<DocInput[]> {
  const { data, error } = await sb
    .from("documents")
    .select("id, code, title, description, file_name, category, document_date, valid_until")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("code")
    .limit(300);
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function sqlCandidates(sb: DB, orgId: string, analysis: Analysis, projectId: string | null): Promise<Candidate[]> {
  const { data, error } = await sb.rpc("ai_candidates", { p_org: orgId, p_analysis: analysis, p_project: projectId ?? undefined });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    analysis,
    fingerprint: r.fingerprint,
    title: r.title,
    body: r.body,
    severity: r.severity,
    confidence: r.confidence,
    claims: r.claims as unknown as Candidate["claims"],
    proposal: r.proposal as unknown as Candidate["proposal"],
  }));
}

async function candidatesFor(
  sb: DB,
  provider: AIProvider,
  local: AIProvider,
  orgId: string,
  analysis: Analysis,
  projectId: string | null,
  stat: AnalysisStats,
): Promise<Candidate[]> {
  if (analysis === "classification" || analysis === "extraction") {
    const docs = await loadDocs(sb, orgId);
    const run = (p: AIProvider) => (analysis === "classification" ? p.classify(docs) : p.extract(docs));
    try {
      return await run(provider);
    } catch (e) {
      if (!provider.external) throw e;
      stat.error = e instanceof Error ? e.message : String(e);
      stat.fallback = "local";
      return run(local);
    }
  }
  const base = (await sqlCandidates(sb, orgId, analysis, projectId)).map((c) => ({ ...c, provider: local.id, model: local.model }));
  if (!provider.external || !COMPOSED.includes(analysis)) return base;
  const out: Candidate[] = [];
  for (const c of base) {
    try {
      out.push(await provider.compose(c));
    } catch (e) {
      stat.error = e instanceof Error ? e.message : String(e);
      stat.fallback = "local";
      out.push(c);
    }
  }
  return out;
}

/** Runs the selected analyses for one organization (optionally one consulting project) and stores the suggestions. */
export async function runAnalyses(
  sb: DB,
  opts: { orgId: string; userId: string; projectId: string | null; analyses: Analysis[]; local: AIProvider },
): Promise<RunResult> {
  const { data: settings } = await sb
    .from("ai_settings")
    .select("provider, model, external_allowed, authorized_by")
    .eq("organization_id", opts.orgId)
    .maybeSingle();
  const { provider, note } = selectProvider(settings as AiSettingsRow);
  const analyses = opts.analyses.filter((a) => a !== "report_summary" || opts.projectId);

  const { data: run, error: runErr } = await sb
    .from("ai_runs")
    .insert({
      organization_id: opts.orgId,
      project_id: opts.projectId,
      analyses,
      provider: provider.id,
      model: provider.model,
      external: provider.external,
      prompt_version: PROMPT_VERSION,
      started_by: opts.userId,
      stats: note ? { note } : {},
    })
    .select("id")
    .single();
  if (runErr || !run) throw new Error(runErr?.message ?? "Không tạo được lượt phân tích.");

  const stats: Partial<Record<Analysis, AnalysisStats>> = {};
  let created = 0;
  try {
    for (const analysis of analyses) {
      const stat: AnalysisStats = { candidates: 0, created: 0, repeated: 0, dropped_claims: 0, dropped_candidates: 0 };
      stats[analysis] = stat;
      const candidates = await candidatesFor(sb, provider, opts.local, opts.orgId, analysis, opts.projectId, stat);
      stat.candidates = candidates.length;
      for (const raw of candidates) {
        const checked = checkCandidate(raw);
        stat.dropped_claims += checked.dropped;
        if (!checked.candidate) {
          stat.dropped_candidates++;
          continue;
        }
        const c = checked.candidate;
        const { data: id, error } = await sb.rpc("record_ai_suggestion", {
          p_run: run.id,
          p: {
            analysis: c.analysis,
            fingerprint: c.fingerprint,
            title: c.title,
            body: c.body ?? null,
            claims: c.claims,
            proposal: c.proposal,
            confidence: c.confidence ?? null,
            severity: c.severity ?? null,
            provider: c.provider ?? provider.id,
            model: c.model ?? provider.model,
          } as unknown as Json,
        });
        if (error) {
          stat.dropped_candidates++;
          stat.error = error.message;
          continue;
        }
        if (id) {
          stat.created++;
          created++;
        } else stat.repeated++;
      }
    }
    await sb
      .from("ai_runs")
      .update({
        status: "succeeded",
        finished_at: new Date().toISOString(),
        stats: { ...(note ? { note } : {}), analyses: stats } as unknown as { [k: string]: Json },
        sent_summary: (provider.sent() ?? undefined) as unknown as Json | undefined,
      })
      .eq("id", run.id);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await sb
      .from("ai_runs")
      .update({
        status: "failed",
        finished_at: new Date().toISOString(),
        error: message,
        stats: { ...(note ? { note } : {}), analyses: stats } as unknown as { [k: string]: Json },
        sent_summary: (provider.sent() ?? undefined) as unknown as Json | undefined,
      })
      .eq("id", run.id);
    throw e;
  }
  return { runId: run.id, stats, created, note };
}
