import { commonFor } from "@/features/prepare/common";
import { ProviderError } from "@/lib/http";
import type { HardLineWriter } from "../types";

/** The common lines of the topic, written by hand. The page has them already and doesn't ask for them here. */
export const mockHardLines: HardLineWriter = {
  find: async ({ topic, language }) => { const lines = commonFor(topic, language).slice(0, 5); if (lines.length < 2) throw new ProviderError("unsupported_language"); return lines.map(({ text, kind }) => ({ text, kind })); },
};
