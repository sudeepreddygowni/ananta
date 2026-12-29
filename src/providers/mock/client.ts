import { asks, condition, limitedWork, terms, termKey } from "@/features/implications/terms";
import type { RespondInput } from "../types";
import { COMMON, TALKS } from "./talks";

const [, impact, boundary, option] = TALKS.scope.topics;
const lines = {
  budget: "I'd like to stay close to the website budget. What would fit within it?",
  target: "I'd like it by the end of the month, before the festival. What would be realistic?",
  ambiguous: "When you say that, do you mean the website or the new app?",
  notPromised: "I won't put that in the schedule yet. What can you confirm?",
  included: "With the price unchanged, would the website still be ready on time?",
  outside: "I understand the app is outside our agreement. What could we do within the current scope?",
  addOn: "I have the extra fee and timing. What would my team need to supply?",
  conditional: "If that condition falls through, what could we still launch?",
  approval: "Who would need to sign off, and by when?",
  withheld: "Which part of the proposal should I leave open?",
  fee: "Is that figure for the app alone or the whole project?",
  unknown: "Could you give me one specific next step?",
  schedule: "Is that when we can test it or when customers can start using it?",
  changedBoth: "Are the new price and date for the same work, or has the scope changed too?",
  testOrder: "If we can place a test order, would it reach a real bakery or stay in the demo?",
  mockOnly: "Then could I show the screens to the team before we choose what to build?",
  feeChange: "Is the new figure replacing the earlier pricing arrangement?",
  priceDate: "I have your price and date. Does that cover the whole app or just the first release?",
  total: "I have your price and date for the app. Is that the total or an addition to the website fee?",
  prototype: "What could my team actually try in the prototype? Could we place a test order?",
  partial: "Which parts would work in that first release, and what would have to wait?",
  clarify: "The website already includes online ordering. I want customers to order from their phones. What would you recommend?",
  change: "I heard a different figure. Does the new price replace the old one or cover different work?",
  reschedule: "Is that a revised deadline for the same work or a separate milestone?",
  conflict: "I heard more than one price. Which amount goes with which work?",
  dates: "I heard two time frames. What would be ready at each point?",
  priceQuestion: "I need to check the budget before agreeing. Would that amount include the website as well?",
  clarifyFee: "Are you quoting a total or an extra fee? I need to separate those before I go back to my team.",
  clarifyPrototype: "For the prototype, what would be interactive and what would just be a screen?",
  mixed: "I'm hearing both a yes and a no. Which part can I count on?",
  uncertain: "What can you confirm now, and what still needs checking?",
  date: "When could my team try it?",
  price: "Would that change what we pay for the website?",
  extra: "I understand it would cost more. How much extra should I budget?",
  deliverable: "What exactly would my team get?",
  details: "Would customers be able to place an order, or just see how it works?",
  website: "How would this affect the website we're already building?",
  next: "What should I take back to my team before we decide?",
  recap: "Could you put the proposed work and any open points in writing?",
  pause: "Let's leave that open for now. What would you like me to check?",
  close: "I'll take that back to my team. Let's review the details before either of us commits.",
};
export const clientText = Object.values(lines);
export const clientClose = lines.close;

function read(raw: string) {
  // Keep a stated proposal before a trailing “Does that work?” separate from
  // figures that only occur inside a question (“Could you pay ₹…?”).
  const statements = raw.split(/(?<=[.!?])\s+/).filter(part => !asks.test(part)).join(" ");
  const text = statements || raw;
  const t = terms(text);
  const question = asks.test(text);
  const partial = limitedWork.test(text) && !/\b(?:won['’]t|can['’]t|cannot|will not|never|not going to) (?:deliver|make|build|show|provide|send) (?:a |the )?(?:prototype|mockup|demo|mvp)\b/i.test(text) && !/\b(?:no|not|without|exclude) (?:a |the )?(?:prototype|demo|mockup|mvp)\b/i.test(text);
  const full = /\b(?:full|entire|complete|working|finished) (?:mobile )?(?:app|application|implementation|version|product)\b/i.test(text);
  const refuses = /\b(?:cannot|can['’]t|won['’]t|unable to|decline|refuse|(?:do|will|can|would) not|not possible)\b|^no\b(?! (?:extra|additional|problem|charge))/i.test(text);
  const accepts = /^(?:yes|sure|agreed|okay|ok|absolutely|no problem)\b|\b(?:i|we)(?:['’]ll| will| can| agree| accept| promise)\b(?! not|['’]t)/i.test(text);
  const unsure = /\b(?:might|maybe|perhaps|unsure|not sure|not certain|not ready|possibly|probably|try|guess|think|could|hope|tentative|aim|not guarantee|no promises)\b/i.test(text);
  const conditional = condition.test(text) && !question;
  const prototype = partial && /prototype|mock[- ]?up|demo|wireframe/i.test(text);
  const features = /\b(?:checkout|payments?|ordering|place (?:a |an )?(?:test )?order|cart|catalogue|log ?in|screens?)\b/i.test(text);
  const mixed = accepts && refuses && !partial && !conditional && !/\b(?:website|site)\b/i.test(text);
  const alternative = partial && /\b(?:but|instead|can (?:show|deliver|offer|provide))\b/i.test(text);
  const negativeTerms = (refuses && !alternative) || /\b(?:not|never|instead of)\b/i.test(text.replace(/\bnot (?:the )?(?:full|whole|complete) (?:app|implementation)\b/gi, ""));
  const boundaryOnly = /\b(?:outside|out of scope|beyond|not part of|not included)\b/i.test(text);
  const charge = /\b(?:extra|additional|charge|fee|costs?|pay|more money|surcharge)\b/i.test(text);
  return { ...t, boundaryOnly, charge, question, partial, prototype, full, features, refuses, accepts, unsure, conditional, mixed, negativeTerms };
}

/** Topic progress is separate from the terms. A fee question is not a quote. */
export function clientTopics(reply: string) {
  const c = read(reply);
  const topics: string[] = [];
  if (c.mixed || c.priceConflict || c.timeConflict) return topics;
  if (/\b(?:understand|festival|your customers|you need|what (?:would|should)|which features|what features)\b/i.test(reply)) topics.push("need");
  if (!c.question && !c.unsure && !c.negativeTerms && (c.prices.length || c.times.length || c.includedPrice || c.charge)) topics.push("impact");
  if (c.boundaryOnly || /\b(?:separate (?:quote|project)|can't (?:add|include)|not covered)\b/i.test(reply)) topics.push("boundary");
  if (!c.question && !c.negativeTerms && (c.partial || c.prices.length || /\b(?:alternative|instead|smaller|later|start with)\b/i.test(reply))) topics.push("option");
  return topics;
}

export function clientHint(line: string) {
  if ([lines.extra,lines.fee,lines.date,lines.price,lines.addOn,lines.change,lines.changedBoth,lines.reschedule,lines.conflict,lines.dates,lines.total].includes(line)) return 1;
  if ([lines.outside,lines.included,lines.priceDate,lines.ambiguous].includes(line)) return 2;
  if ([lines.prototype,lines.clarifyPrototype,lines.partial,lines.details,lines.conditional,lines.deliverable,lines.uncertain].includes(line)) return 3;
  return -1;
}

// Replay only the supplied path. A rewind restores the parent's terms automatically.
// Separate prototype and implementation terms so their dates don't overwrite each other.
type Offer = { price?: string; time?: string; extra?: boolean; included?: boolean; features?: boolean };
type Work = "prototype" | "partial" | "app" | "unspecified";
export function clientReply({ history, reply }: Pick<RespondInput,"history"|"reply">) {
  const offers: Record<Work, Offer> = { prototype: {}, partial: {}, app: {}, unspecified: {} };
  let work: Work = "unspecified";
  function advance(text: string, previous: string) {
    const cue = read(text);
    // Interpret short answers only after a single unambiguous question.
    const yes = /^(?:yes|correct|included|it is|that's right)[.! ]*$/i.test(text.trim());
    const no = /^(?:no|not included|it is not|it isn't)[.! ]*$/i.test(text.trim());
    const inclusion = previous === boundary!.push && (yes || no);
    const testOrder = previous === lines.prototype && (yes || no);
    if (inclusion) {
      cue.includedPrice = yes;
      cue.extra = no;
      cue.charge = no;
      cue.refuses = cue.negativeTerms = false;
    }
    const before = work;
    if (!cue.question && !cue.mixed && !cue.unsure) {
      if (cue.partial && !cue.negativeTerms) work = cue.prototype ? "prototype" : "partial";
      else if (cue.full && !cue.negativeTerms) work = "app";
    }
    if (before === "unspecified" && work !== before) Object.assign(offers[work], offers.unspecified);
    const offer = offers[work];
    const prior = { ...offer };
    if (!cue.question && !cue.mixed && !cue.unsure && !cue.negativeTerms) {
      if (cue.priceConflict) {
        delete offer.price;
        delete offer.included;
        delete offer.extra;
      } else if (cue.prices[0]) offer.price = cue.prices[0];
      if (cue.timeConflict) delete offer.time;
      else if (cue.times[0]) offer.time = cue.times[0];
      if (cue.includedPrice && !cue.priceConflict) {
        delete offer.price;
        offer.included = true;
        offer.extra = false;
      } else if (!cue.priceConflict && (cue.extra || cue.prices.length)) {
        offer.included = false;
        if (cue.extra && cue.charge) offer.extra = true;
      }
      if (cue.features) offer.features = true;
    }
    // An explicit withdrawal invalidates an earlier term, even though the
    // negative reply itself must never supply a replacement.
    if (cue.negativeTerms && !cue.question) {
      if (cue.prices.length) delete offer.price;
      if (cue.times.length) delete offer.time;
    }
    if (testOrder) offer.features = true;
    return { cue, prior, offer, testOrder, yes };
  }
  let previous = "";
  for (const h of history) {
    if (h.user) advance(h.user, previous);
    previous = h.character;
  }
  const { cue: c, prior, offer, testOrder, yes } = advance(reply, previous);
  const used = new Set(history.map(h => h.character));
  const price = offer.price || offer.included;
  const candidates: string[] = [];
  if (testOrder) candidates.push(yes ? lines.testOrder : lines.mockOnly);
  if ((prior.included && offer.price) || (prior.price && offer.included)) candidates.push(lines.feeChange);
  if (c.mixed) candidates.push(lines.mixed);
  if (c.priceConflict) candidates.push(c.prices.length > 1 ? lines.conflict : lines.clarifyFee);
  if (c.timeConflict) candidates.push(lines.dates);
  if (c.question) {
    if (c.prices.length) candidates.push(lines.priceQuestion);
    else if (/budget|pay|price|cost/i.test(reply)) candidates.push(lines.budget);
    else if (/when|deadline|how soon/i.test(reply)) candidates.push(lines.target);
    else candidates.push(lines.clarify);
  }
  if (c.conditional) candidates.push(lines.conditional, lines.approval);
  if (/\b(?:not promising|not committing|no promises|not (?:a )?commitment|not sure|not guaranteed)\b/i.test(reply)) candidates.push(lines.notPromised);
  if (c.partial && !c.negativeTerms && !c.unsure && !c.question) {
    if (c.prototype) candidates.push(offer.features ? lines.clarifyPrototype : lines.prototype);
    else candidates.push(lines.partial);
  }
  if (c.boundaryOnly && !c.partial && !c.prices.length && !c.charge) candidates.push(lines.outside);
  if (c.refuses && !c.partial && !c.mixed && !c.question) candidates.push(option!.push, option!.ask!);
  if (c.unsure) candidates.push(lines.uncertain);
  if (c.negativeTerms && !c.refuses && !c.partial && !c.boundaryOnly) candidates.push(lines.withheld);
  const changedPrice = prior.price && offer.price && termKey(prior.price) !== termKey(offer.price);
  const changedTime = prior.time && offer.time && termKey(prior.time) !== termKey(offer.time);
  if (changedPrice && changedTime) candidates.push(lines.changedBoth);
  else if (changedPrice) candidates.push(lines.change);
  else if (changedTime) candidates.push(lines.reschedule);
  if (price && offer.time && !c.negativeTerms) {
    if (offer.included) candidates.push(lines.included);
    else if (offer.extra) candidates.push(lines.addOn);
    else if (work === "unspecified") candidates.push(lines.priceDate);
    else if (work === "app") candidates.push(lines.total);
  }
  if (c.extra && c.charge && !price && !c.refuses && !c.negativeTerms) candidates.push(lines.extra);
  if (c.accepts && !price && !offer.extra && !c.partial && !c.refuses && !c.unsure) {
    if (offer.time && work === "unspecified" && /\b(?:that|it|this)\b/i.test(reply)) candidates.push(lines.ambiguous);
    candidates.push(boundary!.push);
  }
  if (c.accepts && !offer.time && !price && !offer.extra && !c.partial) candidates.push(impact!.push);
  if (price && !offer.time) candidates.push(lines.date);
  if (offer.time && !price) candidates.push(lines.price);
  if (c.extra && !price && !offer.time) candidates.push(impact!.ask!);
  if (offer.time && !price) candidates.push(lines.schedule);
  if (price && !offer.time && !offer.extra && !offer.included) candidates.push(lines.fee);
  if (!price && !offer.time && !c.accepts && !c.partial && !c.refuses) candidates.push(COMMON.stall);
  if (work === "unspecified") candidates.push(lines.deliverable);
  if (!price && !offer.time && !c.refuses) candidates.push(impact!.ask!, option!.push);
  if (!offer.features) candidates.push(lines.details);
  candidates.push(lines.website, lines.next, lines.recap, lines.pause, lines.unknown);
  // Prefer a new question. If all suitable lines were used, choose the least recent one.
  const last = (line: string) => history.findLastIndex(h => h.character === line);
  return candidates.find(line => !used.has(line)) ?? candidates.reduce((a,b) => last(a) <= last(b) ? a : b);
}
