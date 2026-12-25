/** Suggestions mark missing facts like [your result]. Only the person can fill them in. */
export const placeholders = (text: string): string[] => [...new Set([...text.matchAll(/\[([^\][]{1,80})\]/g)].map((m) => m[1]!.trim()))];

const figures = (text: string) => text.normalize("NFKC").match(/\p{Nd}[\p{Nd},.]*/gu)?.map((n) => n.replace(/[,.]+$/, "").replaceAll(",", "")) ?? [];
/** True when a suggestion states a figure that nobody in the conversation gave. */
export const inventsFigures = (suggestion: string, known: string): boolean => { const given = new Set(figures(known)); return figures(suggestion).some((n) => !given.has(n)); };
