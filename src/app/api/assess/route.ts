import { handle, readJson } from "@/lib/http";
import { getProviders } from "@/providers/registry";
import { AssessRequest } from "@/schemas";

export const POST = (req: Request) =>
  handle("assess", async () => {
    const input = await readJson(req, AssessRequest);
    const { judge, source } = getProviders();
    return Response.json({ judgements: await judge.assess(input), source });
  });
