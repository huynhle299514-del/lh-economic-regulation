import type { Candidate } from "../types";
import type { DocInput } from "../documents";

export type SentSummary = { calls: number; items: number; characters: number; redactions: number; fields: string[] };

/**
 * An AI provider. Facts are always computed from stored records by the analyzers;
 * a provider may only classify text, read dates written in text, and reword claims.
 * Every output goes through the evidence guard (validate.ts) before it is saved.
 */
export interface AIProvider {
  readonly id: "local" | "anthropic";
  readonly external: boolean;
  readonly model: string | null;
  readonly label: string;
  classify(docs: DocInput[]): Promise<Candidate[]>;
  extract(docs: DocInput[]): Promise<Candidate[]>;
  /** Rewords a candidate's claims; must keep its sources and figures. Returns the input unchanged when it cannot. */
  compose(c: Candidate): Promise<Candidate>;
  sent(): SentSummary | null;
}
