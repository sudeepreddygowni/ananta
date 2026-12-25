import { reviewRoute } from "@/server/reviewFiles";

export const GET = (req: Request) => reviewRoute(req);
export const PUT = (req: Request) => reviewRoute(req);
