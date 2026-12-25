import { corpusFile } from "@/server/corpusFiles";

export const GET = async (req: Request, { params }: { params: Promise<{ id: string; clip: string }> }) => { const { id, clip } = await params; return corpusFile(req, id, clip); };
