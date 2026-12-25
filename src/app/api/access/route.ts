import { accessHandlers } from "@/server/accessRoutes";
import { defaultDeps } from "@/server/deps";

export const dynamic = "force-dynamic";
export const { GET, POST, DELETE } = accessHandlers(defaultDeps);
