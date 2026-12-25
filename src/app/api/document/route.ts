import { documentRoute } from "@/server/documentRoutes";

/** Longer than our own limit, so ours is the one that ends a slow read. */
export const maxDuration = 60;
export const { read: POST } = documentRoute();
