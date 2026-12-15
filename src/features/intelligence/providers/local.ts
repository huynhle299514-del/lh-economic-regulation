import { classifyLocal, extractLocal, type DocInput } from "../documents";
import type { Candidate } from "../types";
import type { AIProvider } from "./types";

/** Built-in analyzer: deterministic rules, runs inside the app, sends nothing anywhere. */
export class LocalProvider implements AIProvider {
  readonly id = "local" as const;
  readonly external = false;
  readonly model = "lh-rules-v1";
  readonly label = "Bộ phân tích nội bộ (quy tắc, không gửi dữ liệu ra ngoài)";
  async classify(docs: DocInput[]) {
    return classifyLocal(docs).map((c) => ({ ...c, provider: this.id, model: this.model }));
  }
  async extract(docs: DocInput[]) {
    return extractLocal(docs).map((c) => ({ ...c, provider: this.id, model: this.model }));
  }
  async compose(c: Candidate) {
    return c;
  }
  sent() {
    return null;
  }
}
