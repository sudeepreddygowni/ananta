/**
 * Characters that speech markup is commonly written with. None belongs in a spoken line, so any of them is refused before a
 * provider sees it. This is a general list. It does not say which of them any model uses.
 */
const CHARS = /[[\]<>{}【】]/;
const ENTITY = /&(?:lt|gt|#\w+);/i;

/** Look-alikes such as full-width brackets are folded first, because a provider may fold them too. */
export const hasMarkup = (text: string): boolean => { const t = text.normalize("NFKC"); return CHARS.test(t) || ENTITY.test(t); };

/** Removes stage directions that a language model writes on its own, such as a gesture in brackets. Delivery is a separate field. */
export const withoutDirections = (text: string): string =>
  !hasMarkup(text) ? text : text.normalize("NFKC").replace(/[[<{【][^\]>}】]{0,60}[\]>}】]/g, " ").replace(/[[\]<>{}【】]|&(?:lt|gt|#\w+);/gi, " ").replace(/\s+/g, " ").trim();
