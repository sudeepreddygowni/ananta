import type { z } from "zod";
import { ProviderError } from "@/lib/http";
import type { CallContext } from "../types";

export const BASE = "https://api.sarvam.ai";
export type Client = { post<T extends z.ZodType>(path: string, body: FormData | object, shape: T, ctx?: CallContext): Promise<z.output<T>> };

/** Provider statuses, as documented 25 December 2026. "no" means the request was turned away before any work, so credits are given back. */
export function errorFor(status: number): ProviderError {
  if (status === 401 || status === 402 || status === 403) return new ProviderError("no_credits", "no");
  if (status === 429) return new ProviderError("rate_limited", "no");
  if (status >= 400 && status < 500) return new ProviderError("bad_input", "no", status);
  return new ProviderError("provider_down");
}

/** One request, one attempt. The provider's own error text is dropped, because it could name a private model or quote the person. */
export function createClient(o: { apiKey: string; fetch: typeof fetch; base?: string }): Client {
  return {
    post: async (path, body, shape, ctx) => {
      const form = body instanceof FormData;
      let res: Response, data: unknown;
      ctx?.sending();
      try {
        res = await o.fetch(path.startsWith("https://") ? path : `${o.base ?? BASE}${path}`, {
          method: "POST", signal: ctx?.signal, redirect: "error",
          headers: { "api-subscription-key": o.apiKey, ...(!form && { "content-type": "application/json" }) }, body: form ? body : JSON.stringify(body),
        });
        if (res.ok) data = await res.json();
      } catch { throw new ProviderError("provider_down"); }
      if (!res.ok) throw errorFor(res.status);
      const parsed = shape.safeParse(data);
      if (!parsed.success) throw new ProviderError("model_invalid");
      return parsed.data;
    },
  };
}
