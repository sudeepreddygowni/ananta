/** English sample only. A mention is evidence of wording, never proof of agreement. */
const month = /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/.source;
const ordinal = /\d{1,2}(?:st|nd|rd|th)?/.source;
const calendar = [
  /monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight/.source,
  /(?:the )?end of (?:the |this )?month|month[- ]end|next (?:week|month)/.source,
  /(?:in )?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?|months?)/.source,
  /\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/.source,
  month+" "+ordinal, ordinal+" "+month, /(?:the )?\d{1,2}(?:st|nd|rd|th)/.source,
];
export const dates = new RegExp(String.raw`\b(?:(?:by|before|after|until|on|next|this|no later than)\s+){0,2}(?:${calendar.join("|")})\b`, "gi");
const amounts = /(?:[₹$€£]|\b(?:rs\.?|inr|usd))\s*\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k|lakhs?|thousand|crores?))?\b|\b\d+(?:,\d+)*(?:\.\d+)?\s*(?:k|lakhs?|rupees?|inr|usd|dollars?|thousand|crores?)\b|\b(?:for|costs?|charge|price|fee|quote|budget)\s+(?:is\s+)?(?:\d{1,3}(?:,\d+)+|\d{3,})\b/gi;
export const condition = /\b(?:if|unless|provided|providing|assuming|subject to|only (?:after|when|once)|once|as long as|on condition|depends? on|pending|when|contingent on|in return for)\b/i;
export const limitedWork = /\b(?:prototype|mock[- ]?up|demo|mvp|partial|half (?:of )?(?:the )?(?:work|app|features)|part of (?:the )?app|first (?:phase|version)|phase (?:1|one)|wireframe|preview|only (?:the )?(?:design|screens?|website|checkout|ordering))\b/i;
const separate = /\b(?:outside|beyond|out of scope|not (?:part|included|covered)|separate(?:ly)?|add[- ]on|extra|additional|new (?:fee|quote))\b/i;
const included = /\b(?:no (?:extra|additional) (?:cost|charge|fee)|no charge|for free|free of charge|same (?:price|fee|cost)|at no cost|included in (?:the )?price)\b/i;
export const asks = /[?？]|^(?:what|why|when|how|which|could you|can you|do you|is it|would you|can we|can i|shall we|will you|are you)\b/i;

export const termKey = (s: string) => s.toLowerCase().replace(/^(by|on) |[, ]/g, "");

export function terms(text: string) {
  const prices = text.match(amounts) ?? [];
  const times = text.match(dates) ?? [];
  const unique = (xs: string[]) => new Set(xs.map(termKey)).size;
  const extra = separate.test(text.replace(/\bno (extra|additional) (cost|charge|fee)\b/gi, ""));
  const includedPrice = included.test(text) && !/\b(?:not|can't|cannot|won't|isn't|is not)\b/i.test(text);
  const priceConflict = unique(prices) > 1 || (includedPrice && extra && /\b(?:charge|fee|cost|pay)\b/i.test(text));
  const timeConflict = unique(times) > 1;
  return { prices, times, priceConflict, timeConflict, extra, includedPrice };
}
