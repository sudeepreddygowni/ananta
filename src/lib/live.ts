import { AccessStatus } from "@/schemas";
import { access, setAccess } from "./access";
import { call, json, read } from "./request";

export { access };
/** Asks the server whether live conversations are open to this visitor. Any failure means no. */
export async function refresh() { try { setAccess(await read(await call("/api/access", {}), AccessStatus)); } catch { setAccess(null); } }
/** Swaps a code for a cookie that scripts cannot read. The code is not kept. */
export const enter = async (code: string) => { setAccess(await read(await call("/api/access", json({ code })), AccessStatus)); };
export const leave = async () => { setAccess(await read(await call("/api/access", { method: "DELETE" }), AccessStatus)); };
