import "server-only";
import { AnthropicProvider, DEFAULT_ANTHROPIC_MODEL } from "./anthropic";
import { LocalProvider } from "./local";
import type { AIProvider } from "./types";

export type AiSettingsRow = {
  provider: string;
  model: string | null;
  external_allowed: boolean;
  authorized_by: string | null;
} | null;

export type ProviderChoice = { provider: AIProvider; note: string | null };

/** Server-side key for the external provider. Never stored in the database or sent to the browser. */
export function externalKeyConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.LH_AI_ANTHROPIC_API_KEY?.trim();
}

/**
 * Picks the provider for a run. An external provider is used only when BOTH
 *  - the organization's owner authorized it (ai_settings.external_allowed, enforced in the database), and
 *  - the server has a key for it.
 * Otherwise the built-in analyzer runs and nothing leaves the app.
 */
export function selectProvider(settings: AiSettingsRow, env: NodeJS.ProcessEnv = process.env): ProviderChoice {
  if (settings?.provider === "anthropic") {
    if (!settings.external_allowed || !settings.authorized_by) {
      return { provider: new LocalProvider(), note: "external_not_authorized" };
    }
    const apiKey = env.LH_AI_ANTHROPIC_API_KEY?.trim();
    if (!apiKey) return { provider: new LocalProvider(), note: "external_key_missing" };
    return {
      provider: new AnthropicProvider(
        { apiKey, baseURL: env.LH_AI_ANTHROPIC_BASE_URL?.trim() || undefined },
        settings.model?.trim() || DEFAULT_ANTHROPIC_MODEL,
      ),
      note: null,
    };
  }
  return { provider: new LocalProvider(), note: null };
}
