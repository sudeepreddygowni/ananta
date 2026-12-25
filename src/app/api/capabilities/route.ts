import { capabilitiesHandler } from "@/server/capabilities";
import { defaultDeps } from "@/server/deps";

export const dynamic = "force-dynamic";
export const GET = capabilitiesHandler(defaultDeps);
