const LOCAL = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;
/** True only for a request to this computer, from this computer. Private study files are served under no other condition, and never by a deployed site. */
export const onThisMachine = (req: Request, deployed = Boolean(process.env.VERCEL)) => !deployed && LOCAL.test(req.headers.get("host") ?? "");
export const gone = () => Response.json({ error: { code: "not_found", message: "There is nothing here." } }, { status: 404, headers: { "cache-control": "no-store" } });
