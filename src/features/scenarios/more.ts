import type { ScenarioId } from "@/schemas";
import type { Scenario } from "./data";
import { ask } from "./questions";

/** Scenarios added on 25 December 2026. Each one is data: the engine, the review and the map treat them like the first two. */
export const MORE: Record<Exclude<ScenarioId, "interview" | "offer">, Scenario> = {
  technical: {
    id: "technical", version: 1, category: "career", title: "Technical interview",
    summary: "Explain one thing you built to someone who will look for the weak spot.",
    setting: "A technical round about a system or feature you have built.",
    goal: "Show how it works, why you built it that way, and where it breaks.",
    topics: ["How it works", "Why this way", "What broke", "What changes at scale"],
    characters: [
      { id: "sana", name: "Sana Qureshi", role: "Staff engineer", manner: "Quick, and interested in what you rejected.", speaker: "one" },
      { id: "nikhil", name: "Nikhil Varma", role: "Principal engineer", manner: "Calm and exact. Goes one level deeper each time.", speaker: "two" },
    ],
    questions: ask("direct", "clear", "example", "why", "polite"),
    hiddenGoals: ["Hear the whole path, not one component", "Hear an option you rejected", "Hear a real failure", "Hear what you would change under load"],
  },
  scope: {
    id: "scope", version: 1, category: "negotiation", title: "Client wants more",
    summary: "A client you like asks for extra work at the same price. Say no without losing them.",
    setting: "A call with a client, halfway through a fixed-price project.",
    goal: "Protect the agreed work, and leave the client with a choice they can accept.",
    topics: ["What they need", "What it takes", "Where the line is", "A way forward"],
    characters: [
      { id: "farah", name: "Farah Siddiqui", role: "Client, runs a home bakery chain", manner: "Warm, busy, and sure that it is a small thing.", speaker: "one" },
      { id: "vikram", name: "Vikram Shetty", role: "Client, operations head", manner: "Practical. Wants a date and a number.", speaker: "two" },
    ],
    questions: ask("heard", "terms", "why", "direct", "clear"),
    hiddenGoals: ["Launch before the festival season", "Keep the total close to what was agreed", "Accept a smaller first version if someone offers it"],
  },
  viva: {
    id: "viva", version: 1, category: "education", title: "Viva",
    summary: "Defend your project to an examiner who has read it closely.",
    setting: "An oral examination on a project or dissertation you wrote.",
    goal: "Explain your question, your method and your finding, and be open about the limits.",
    topics: ["The question", "The method", "The finding", "The limits"],
    characters: [
      { id: "lakshmi", name: "Dr. Lakshmi Narayanan", role: "External examiner", manner: "Courteous. Doesn't let a loose claim pass.", speaker: "one" },
      { id: "thomas", name: "Dr. Thomas Kurian", role: "Head of department", manner: "Patient, and fond of simple explanations.", speaker: "two" },
    ],
    questions: ask("direct", "why", "example", "clear", "polite"),
    hiddenGoals: ["Check that you did the work", "Hear a reason for the method", "Hear a finding in one sentence", "Hear a limit you noticed yourself"],
  },
  admission: {
    id: "admission", version: 1, category: "education", title: "University admission",
    summary: "Say why this subject, and why here, without repeating your application.",
    setting: "An admission interview for a course you have applied to.",
    goal: "Give a real reason, something you did about it, and what you would bring.",
    topics: ["Why this subject", "What you've done", "Why here", "What comes next"],
    characters: [
      { id: "ritu", name: "Prof. Ritu Sethi", role: "Course director", manner: "Curious, and quick to ask for an example.", speaker: "one" },
      { id: "anil", name: "Prof. Anil Deshpande", role: "Admissions panel", manner: "Friendly. Has heard every rehearsed answer.", speaker: "two" },
    ],
    questions: ask("why", "example", "direct", "clear", "polite"),
    hiddenGoals: ["Hear a reason that is yours", "Hear something you did without being asked", "Hear that you know what the course is", "Hear a plan, even a rough one"],
  },
  pitch: {
    id: "pitch", version: 1, category: "business", title: "Investor pitch",
    summary: "A few minutes with an investor who has seen ten of these today.",
    setting: "A first meeting with an early-stage investor.",
    goal: "Make the problem, the proof and the ask clear enough to earn a second meeting.",
    topics: ["The problem", "Your answer", "The proof", "The ask"],
    characters: [
      { id: "rhea", name: "Rhea Kapadia", role: "Early-stage investor", manner: "Polite, fast, and allergic to big words.", speaker: "one" },
      { id: "sameer", name: "Sameer Kulkarni", role: "Angel investor, former founder", manner: "Relaxed. Asks about customers first.", speaker: "two" },
    ],
    questions: ask("clear", "example", "why", "direct", "polite"),
    hiddenGoals: ["Know who has the problem", "Know why the present way isn't enough", "Hear one piece of proof", "Hear exactly what is being asked for"],
  },
  discovery: {
    id: "discovery", version: 1, category: "business", title: "Client discovery call",
    summary: "Someone needs help and doesn't know what kind. Ask before you offer.",
    setting: "A first call with a possible client who runs six clinics.",
    goal: "Learn how things work today, what it costs them and who decides, then agree a next step.",
    topics: ["How it works now", "What it costs them", "Who decides", "The next step"],
    characters: [
      { id: "nandini", name: "Nandini Rao", role: "Clinic operations manager", manner: "Precise. Answers exactly what you ask.", speaker: "one" },
      { id: "harish", name: "Harish Gowda", role: "Owner of six clinics", manner: "Open, a little tired, and easy to lead off the point.", speaker: "two" },
    ],
    questions: ask("ask", "heard", "clear", "example", "why"),
    hiddenGoals: ["Be asked about the work before hearing a pitch", "Say what missed bookings cost", "Bring in the person who signs", "Leave with one clear step"],
  },
  introduction: {
    id: "introduction", version: 1, category: "everyday", title: "Introduce yourself",
    summary: "Meet someone new, say who you are, and keep it going. A gentle place to start.",
    setting: "A small community evening where nobody knows anybody.",
    goal: "Say who you are, share one thing worth remembering, and ask about them.",
    topics: ["Who you are", "Something to remember", "A question back"],
    characters: [
      { id: "leela", name: "Leela Thomas", role: "Also new here", manner: "Easy to talk to, and happy with short answers.", speaker: "one" },
      { id: "imran", name: "Imran Sheikh", role: "Helps to run the evening", manner: "Cheerful. Likes to connect people.", speaker: "two" },
    ],
    questions: ask("clear", "example", "ask", "why", "polite"),
    hiddenGoals: ["Learn your name and what you do", "Find something in common", "Be asked something too"],
  },
  misunderstanding: {
    id: "misunderstanding", version: 1, category: "everyday", title: "Clear up a misunderstanding",
    summary: "A friend waited an hour for you. You each remember the plan differently.",
    setting: "At home, the evening after a plan went wrong.",
    goal: "Hear their side, explain yours without blame, and agree what happens next time.",
    topics: ["Their side", "What happened", "Your part", "Next time"],
    characters: [
      { id: "kabir", name: "Kabir Anand", role: "Your flatmate", manner: "Hurt, and trying to be fair.", speaker: "two" },
      { id: "pallavi", name: "Pallavi Joshi", role: "A close friend", manner: "Direct. Forgives quickly when you are.", speaker: "one" },
    ],
    questions: ask("heard", "why", "direct", "clear", "example"),
    hiddenGoals: ["Be heard before any explanation", "Hear what happened, without excuses", "Know it won't happen again"],
  },
  audience: {
    id: "audience", version: 1, category: "speaking", title: "Questions from the audience",
    summary: "Your talk is over. The hardest part is the person in the third row.",
    setting: "The question time after a talk you have just given.",
    goal: "Answer first, support it, say what you don't know, and bring it back to your point.",
    topics: ["A straight answer", "Your support", "What you don't know", "Back to your point"],
    characters: [
      { id: "tara", name: "Tara Bose", role: "In the third row", manner: "Fair, sharp, and not satisfied by a general answer.", speaker: "one" },
      { id: "joseph", name: "Joseph D'Souza", role: "Works in your field", manner: "Friendly. Has tried it, and it didn't work.", speaker: "two" },
    ],
    questions: ask("direct", "example", "why", "clear", "polite"),
    hiddenGoals: ["Hear yes or no first", "Hear where the claim comes from", "Hear a limit admitted without a fight", "Leave with the main idea"],
  },
};
