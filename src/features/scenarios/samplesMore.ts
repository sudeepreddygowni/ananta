import type { ScenarioId } from "@/schemas";

/** One example reply for each topic, in topic order. English only, like the sample conversations they belong to. */
export const REPLIES: Record<Exclude<ScenarioId, "interview" | "offer">, string[]> = {
  technical: [
    "I built a booking service for a clinic. A request reaches the API, we check the slot in the database, and then a queue sends the confirmation message.",
    "I considered sending the message directly, but I chose a queue because a slow message provider would have blocked every booking.",
    "One evening the queue stopped and nobody noticed. Two hundred messages went out late, so I added an alert for its length.",
    "The database would strain first. I would add a cache for free slots, and split old bookings into their own table.",
  ],
  scope: [
    "I understand, you want people to order from their phones before the festival. What should they be able to do there first?",
    "An app with ordering and payment is about six weeks of work, and it would push the website back by a month.",
    "What we agreed covers the website and online ordering. The app is outside that, so I can't add it at the same price.",
    "We could start with a simple version that opens from the home screen in two weeks, and build the full app after the festival.",
  ],
  viva: [
    "I wanted to find out whether evening classes help working students stay in college, because so many leave in the first year.",
    "I compared two groups of students over one term and interviewed twelve of them, because the marks alone could not explain why they stayed.",
    "I found that students in evening classes missed fewer days. The clearest difference was in the second month.",
    "My sample was small and came from one college, so I would not claim it holds for every city.",
  ],
  admission: [
    "It started when our well ran dry and an engineer explained why. I noticed that nobody else in the village had been told.",
    "I read about groundwater on my own, and I made a simple map of forty wells with my school club.",
    "This course teaches water and public policy together. Your field project in the second year is why I applied here.",
    "In the first year I want to learn to model rainfall. After that, I hope to work with small towns on their water plans.",
  ],
  pitch: [
    "Small shop owners lose an hour every night matching payments by hand, because each app sends its own report.",
    "We make one report from all of them. Unlike an accounting package, our app needs no typing and no training.",
    "So far, 40 shops use it every day and 12 of them are paying. Nobody has left since October.",
    "We are raising 60 lakh to reach 500 shops in a year. I'd also like an introduction to a payments company.",
  ],
  discovery: [
    "Before I suggest anything, how does a booking happen today, from the first phone call?",
    "That sounds tiring for everyone. How often do people miss their appointment, and what does that cost you?",
    "Who else would need to agree to a change, and is there a date you have in mind?",
    "Could I visit one clinic next week, and then meet you and your partner with a short plan?",
  ],
  introduction: [
    "I'm Asha. I teach maths at a school near the lake.",
    "On weekends I cook with my grandmother. I'm learning her recipes, because nobody ever wrote them down.",
    "Two months is not long! What made you move here?",
  ],
  misunderstanding: [
    "You waited a whole hour and I wasn't there. I'm sorry, that must have been horrible.",
    "I thought we had said seven, and my phone was in my bag during a meeting. I saw your messages only at half past.",
    "I should have checked the time with you in the morning. That part is on me.",
    "Next time I'll confirm on the day, before I leave. And let me make dinner tonight.",
  ],
  audience: [
    "The short answer is no, not for everyone. It works best for teams of fewer than ten people.",
    "For example, we tested it with six small teams, and five of them kept using it after three months.",
    "I don't know yet whether it works in shift work. We haven't tested that, and I can see why it might fail.",
    "Which is why my main point is smaller than it sounded. Start with one meeting, and see if it helps.",
  ],
};
