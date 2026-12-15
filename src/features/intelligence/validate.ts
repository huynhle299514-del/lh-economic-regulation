import type { Candidate, Claim, Figures, SourceRef } from "./types";

/**
 * Evidence guard. A claim is kept only if
 *  - it cites at least one source record (and, when given, only allowed ones);
 *  - every quoted text, date and record code in it appears in its figures;
 *  - every number in it equals a figure (or a ratio figure × 100), allowing for display rounding.
 * Anything else would be a fact the data does not contain, so it is dropped.
 */

const QUOTED = /"([^"]+)"|“([^”]+)”/g;
const DATE = /\b\d{1,2}\/\d{1,2}\/\d{4}\b|\b\d{1,2}\/\d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{4}-\d{2}\b/g;
const CODE = /\b[A-Z]{1,4}-\d{2,}\b/g;
const NUM = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;

export function parseVnNumber(token: string): number {
  return Number(token.replace(/\./g, "").replace(",", "."));
}

function figureStrings(f: Figures): string[] {
  return Object.values(f).filter((v): v is string => typeof v === "string" && v.length > 0);
}
function figureNumbers(f: Figures): number[] {
  const out: number[] = [];
  for (const v of Object.values(f)) {
    const n = typeof v === "number" ? v : typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
    if (Number.isFinite(n)) out.push(n, Math.abs(n), n * 100, Math.abs(n) * 100);
  }
  return out;
}

function numberMatches(v: number, nums: number[]): boolean {
  const tol = Number.isInteger(v) ? 0.5 : 0.051;
  return nums.some((f) => Math.abs(f - v) <= Math.max(tol, Math.abs(f) * 1e-6));
}

export type ClaimCheck = { ok: boolean; problems: string[] };

export function checkClaim(claim: Claim, allowed?: (s: SourceRef) => boolean): ClaimCheck {
  const problems: string[] = [];
  if (!claim.text || !claim.text.trim()) problems.push("empty");
  if (!Array.isArray(claim.sources) || claim.sources.length === 0) problems.push("no_source");
  if (allowed && claim.sources?.some((s) => !allowed(s))) problems.push("unknown_source");

  const strs = figureStrings(claim.figures ?? {});
  const inFigures = (t: string) => strs.some((s) => s.includes(t));
  let rest = claim.text ?? "";

  // Names and titles taken verbatim from the records may contain digits of their own.
  for (const s of [...strs].filter((x) => x.length >= 4).sort((a, b) => b.length - a.length)) {
    rest = rest.split(s).join(" ");
  }
  rest = rest.replace(QUOTED, (_m, a: string | undefined, b: string | undefined) => {
    const q = (a ?? b ?? "").trim();
    if (q && !inFigures(q)) problems.push(`quote:${q}`);
    return " ";
  });
  rest = rest.replace(DATE, (d) => {
    if (!inFigures(d)) problems.push(`date:${d}`);
    return " ";
  });
  rest = rest.replace(CODE, (c) => {
    if (!inFigures(c)) problems.push(`code:${c}`);
    return " ";
  });
  const nums = figureNumbers(claim.figures ?? {});
  for (const token of rest.match(NUM) ?? []) {
    const v = parseVnNumber(token);
    if (!numberMatches(v, nums)) problems.push(`number:${token}`);
  }
  return { ok: problems.length === 0, problems };
}

export type CandidateCheck = { candidate: Candidate | null; dropped: number; problems: string[] };

/** Keeps the claims that pass; a candidate with no remaining claim (or a title that fails) is dropped. */
export function checkCandidate(c: Candidate, allowed?: (s: SourceRef) => boolean): CandidateCheck {
  const problems: string[] = [];
  const kept: Claim[] = [];
  for (const claim of c.claims) {
    const r = checkClaim(claim, allowed);
    if (r.ok) kept.push(claim);
    else problems.push(...r.problems);
  }
  // The title is shown as a headline, so its figures must also come from the claims.
  const allFigures: Figures = Object.assign({}, ...c.claims.map((x) => x.figures ?? {}));
  const titleCheck = checkClaim({ text: c.title, sources: [{ type: "project", id: "-" }], figures: allFigures });
  if (!titleCheck.ok) problems.push(...titleCheck.problems.map((p) => `title:${p}`));
  const dropped = c.claims.length - kept.length;
  if (kept.length === 0 || !titleCheck.ok) return { candidate: null, dropped: c.claims.length, problems };
  return { candidate: { ...c, claims: kept }, dropped, problems };
}
