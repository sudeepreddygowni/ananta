import type { ScenarioId } from "@/schemas";
import type { TalkId } from "@/features/scenarios/rules";
import { sentences } from "./analyse";

/** The sample version of the scenarios in more.ts: English only, written by hand, and followed by fixed rules. Other languages need a live model. */
export type { TalkId };
export type Topic = {
  /** What counts as covering it. */ says: RegExp;
  /** The question that opens it. Absent for the first, which the opening line asks. */ ask?: string;
  /** Asked again, more plainly. */ push: string;
  hint: string; why: string; steps: string[]; ways: [string, string];
};
export type Talk = { /** Answers get a short acknowledgement first. Off where the next line already has its own. */ acks: boolean; topics: Topic[]; done: string; phrases: [phrase: string, meaning: string][] };

/** Lines any character can say. Each is recorded once for each speaker, and joins the line that follows it. */
export const COMMON = {
  ack: ["Thanks, that's clear.", "Right, I follow.", "Good, that helps."],
  clarify: "Sure, let me put it more simply.",
  stall: "I still don't have a clear answer. Could you try once more?",
  early: "Let's stop here for today, and try again another time.",
  limit: "That's all the time we have. Thank you.",
};

export const TALKS: Record<TalkId, Talk> = {
  technical: {
    acks: true,
    topics: [
      { says: /\b(?:request|user|server|service|database|queue|api|screen|page|app|then|first|calls?|sends?|stores?|reads?|writes?|runs?)\b/i, push: "Follow one request for me. What happens first, and what happens next?",
        hint: "Follow one request from the moment it arrives to the answer.", why: "A path is easier to follow than a list of parts.", steps: ["What starts it", "What happens in the middle", "What comes out"],
        ways: ["When someone [starts the action], the request goes to [first part]. It then [what happens next] and returns [the answer].", "It has three parts: [first], [second] and [third]. A user only ever sees [what they see]."] },
      { says: /\b(?:because|instead|rather than|chose|choice|trade.?off|simpler|cheaper|considered|rejected|decided)\b/i, ask: "Why did you build it that way? Tell me one option you turned down.", push: "What else could you have used, and why didn't you?",
        hint: "Name the option you rejected, and the reason.", why: "A choice shows judgement only when there was another one.", steps: ["The other option", "What it would have cost", "Why yours fitted"],
        ways: ["I considered [other option], but I chose [yours] because [reason].", "The simpler choice was [option]. It would have failed when [situation]."] },
      { says: /\b(?:fail\w*|broke|bug|crash\w*|outage|slow|wrong|error|timed? ?out|lost|down|mistake|problem|stopped|late|alert)\b/i, ask: "What broke, once real people used it?", push: "Tell me about one failure. What did you see, and what did you do?",
        hint: "Pick one real failure and say what you did.", why: "They trust people who know where their own work breaks.", steps: ["What you noticed", "What caused it", "What you changed"],
        ways: ["The [part] failed when [situation]. I found it by [how], and fixed it with [change].", "We saw [symptom]. The cause was [cause], so I [action]."] },
      { says: /\b(?:scale|cache|split|shard|load|more users|ten times|replica|batch|bottleneck|strain)\b/i, ask: "Now give it ten times the users. What do you change first?", push: "Which part would fall over first, and how would you know?",
        hint: "Name the first part to strain, then the change.", why: "Ten times is about finding the narrowest point.", steps: ["The narrowest part", "How you'd measure it", "The change"],
        ways: ["[Part] would strain first. I would [change] and watch [measure].", "Before changing anything I would measure [thing]. I expect [part] to be the limit."] },
    ],
    done: "That's a proper walk through, including the parts that hurt. I have what I need. Thank you.",
    phrases: [["The trade-off was", "Shows there was a choice"], ["It broke when", "Leads into an honest failure"], ["I'd measure that by", "Shows how you would know"]],
  },
  scope: {
    acks: false,
    topics: [
      { says: /\b(?:understand|sounds like|i see|makes sense|festival|need|what would|what should|who will|important|hear you|help me)\b/i, push: "Do you see why we need this now? The festival season is close.",
        hint: "Show that you see why they want it, before you talk about price.", why: "People listen to a limit after they feel understood.", steps: ["What they want", "Why it matters to them", "One question about it"],
        ways: ["I understand that you want [what they need] before [their date]. What should people be able to do in the app first?", "It makes sense to want this for [reason]. Which part matters most to you?"] },
      { says: /\b(?:weeks?|days?|hours?|cost|lakh|₹|time|take|delay|push|extra)\b/i, ask: "Fine. So what would it really take?", push: "Give me something I can plan with. How long, and how much?",
        hint: "Say what it takes in days, money or delayed work.", why: "A number turns a refusal into a plan.", steps: ["How long it takes", "What it would delay", "What it would cost"],
        ways: ["An app like that is about [number of weeks] of work. It would push [other work] by [time].", "It would take [time] and cost [amount]."] },
      { says: /\b(?:agreed|agreement|scope|outside|not included|separate|contract|can't|cannot|original|not part)\b/i, ask: "But we already have an agreement. Isn't this part of it?", push: "So is it included, or is it not?",
        hint: "Say plainly that it is outside what you agreed.", why: "A soft no is heard as a yes.", steps: ["What was agreed", "That this is outside it", "No apology needed"],
        ways: ["What we agreed covers [agreed work]. The app is separate from that.", "[The new request] is outside the original scope, so I can't add it at the same price."] },
      { says: /\b(?:instead|could|option|first version|smaller|later|phase|after|start with|alternatively|either|or we)\b/i, ask: "I can't go back with nothing. What can you offer me?", push: "Is there a smaller version we could have in time?",
        hint: "Offer two choices they can say yes to.", why: "A choice keeps the client and the boundary.", steps: ["A smaller version now", "The full version later", "Ask which one they prefer"],
        ways: ["We could make [smaller version] by [date], and the full app after that. Would that work?", "You can have [option one] now, or [option two] later for [amount]. Which suits you?"] },
    ],
    done: "That I can take back to my team. Send me both options in writing, and we'll choose by Friday.",
    phrases: [["What we agreed covers", "Points to the agreement, not to a person"], ["We could do that if", "A yes with a condition"], ["Which matters more to you", "Hands them the choice"]],
  },
  viva: {
    acks: true,
    topics: [
      { says: /\b(?:whether|question|find out|why|how|asked|wanted to know|explore|investigate|problem)\b/i, push: "Put it as one question. What did you want to find out?",
        hint: "Say it as one question a stranger could understand.", why: "Everything else in the viva hangs on this sentence.", steps: ["The question", "Who it matters to", "Why nobody had answered it"],
        ways: ["I wanted to find out whether [your question]. It matters because [reason].", "My question was [your question], for [people or place]."] },
      { says: /\b(?:interview\w*|survey\w*|data|sample|experiment|measured|compared|collected|method|tested|because|analysed|model)\b/i, ask: "How did you go about answering it, and why that method?", push: "What did you do first, and with how many people or cases?",
        hint: "Say what you did and why that way fitted the question.", why: "They are checking that the work is yours.", steps: ["What you collected", "How you studied it", "Why this method"],
        ways: ["I [what you did] with [number and kind of cases], because [reason].", "I compared [first thing] with [second thing]. I chose this because [reason]."] },
      { says: /\b(?:found|showed|result|increase\w*|decrease\w*|higher|lower|difference|no effect|suggests?)\b/i, ask: "And what did you find?", push: "If I remember one result, which one should it be?",
        hint: "Give the main finding in one sentence, then one figure.", why: "A finding they can repeat is one they will credit.", steps: ["The finding", "One figure", "What it means"],
        ways: ["I found that [main finding]. The clearest sign was [figure].", "The result showed [finding], which suggests [meaning]."] },
      { says: /\b(?:limit\w*|small|only|could not|couldn't|next time|would have|bias|weakness|not enough|further|general)\b/i, ask: "Where would you be careful with that result?", push: "What can your project not tell us?",
        hint: "Name one real limit, and what you would do about it.", why: "Naming it yourself is stronger than being caught by it.", steps: ["The limit", "What it affects", "What you'd do next"],
        ways: ["My sample was limited to [group], so it may not hold for [others].", "With more time I would [next step], because [reason]."] },
    ],
    done: "Good. You know what you did, and you know where it stops. That's all from me.",
    phrases: [["My question was", "Opens with the point"], ["The data suggests", "Careful, without being weak"], ["One limit is", "Shows you have thought about it"]],
  },
  admission: {
    acks: true,
    topics: [
      { says: /\b(?:because|since|when i|always|started|interest\w*|love|curious|noticed|grew|wanted|first time)\b/i, push: "When did it first catch your attention? Give me the moment.",
        hint: "Tell one moment that made you care about it.", why: "A moment is yours. A general reason could be anybody's.", steps: ["The moment", "What you noticed", "Why it stayed with you"],
        ways: ["It started when [moment]. I noticed [what you noticed], and I kept thinking about it.", "I want to study it because [reason that is yours]."] },
      { says: /\b(?:i (?:\w+ed|built|made|read|wrote|ran|taught|led|took|began)|project|club|course|book|volunteer\w*)\b/i, ask: "What have you done about it so far, that nobody asked you to do?", push: "One thing is enough. What did you make, read or try?",
        hint: "Name one thing you did without being told.", why: "It proves the interest in a way no adjective can.", steps: ["What you did", "Why you did it", "What you learned"],
        ways: ["On my own, I [what you did]. I learned that [lesson].", "I spent [time] on [activity], because I wanted to [reason]."] },
      { says: /\b(?:here|this (?:course|programme|program|university|department|place)|your|faculty|lab|teach\w*|module)\b/i, ask: "Many places teach this. Why here?", push: "What is in this course that you can't get elsewhere?",
        hint: "Mention one real thing about this course.", why: "It shows you chose them, and not only a subject.", steps: ["One thing about the course", "How it fits you", "What you'd do with it"],
        ways: ["This course offers [particular thing], and I want to [what you'd do with it].", "I chose this place for [reason], which matters to me because [why]."] },
      { says: /\b(?:want to|hope|plan|after|would like|future|become|bring|contribute|years?)\b/i, ask: "Suppose you join us. What would you want to do with it?", push: "It can be a rough plan. What would you try in the first year?",
        hint: "A rough plan is enough. Make it particular.", why: "They are picturing you in the room.", steps: ["The first thing you'd try", "Who it could help", "What you'd bring"],
        ways: ["In the first year I would like to [plan]. After that, I hope to [longer plan].", "I would bring [what you bring] to the class, and I want to work on [topic]."] },
    ],
    done: "Thank you. I know more about you now than the form told me. We'll write to you.",
    phrases: [["It started when", "Begins with a moment"], ["What drew me here was", "Shows you chose this place"], ["I'd like to try", "A plan without a promise"]],
  },
  pitch: {
    acks: true,
    topics: [
      { says: /\b(?:people|customers?|shops?|farmers?|students?|owners?|families|teams?|patients?|lose|waste|struggle|can't|problem|every)\b/i, push: "Describe one person who has this problem. What does their day look like?",
        hint: "Describe one customer and what goes wrong for them.", why: "A person is easier to remember than a market.", steps: ["Who they are", "What goes wrong", "What it costs them"],
        ways: ["[Kind of customer] lose [time or money] every [period], because [cause].", "Think of [one customer]. Today they have to [what they do now]."] },
      { says: /\b(?:we (?:help|make|built|let|give|offer)|our|app|product|service|unlike|instead|so that|different)\b/i, ask: "They manage somehow today. What do you do that's better?", push: "Say it in one sentence, without the technology.",
        hint: "One sentence: what you do, for whom, and how it differs.", why: "If they can repeat it, they can sell it for you.", steps: ["What it does", "For whom", "How it differs from today"],
        ways: ["We help [customer] to [result], without [today's trouble].", "Unlike [what they use now], our product [difference]."] },
      { says: /\b(?:\d|users?|paying|pilot|sales|revenue|waitlist|tested|trial|signed|months?|growth|repeat)\b/i, ask: "What have you seen that tells you this works?", push: "Has anybody used it or paid for it yet?",
        hint: "Give the strongest true thing you have, however small.", why: "One paying customer beats a large forecast.", steps: ["What happened", "The number", "What it shows"],
        ways: ["So far, [number] customers have [what they did].", "We tested it with [who]. [What happened]."] },
      { says: /\b(?:raising|looking for|ask|need|lakh|crore|₹|introduc\w+|invest\w*|funding|help with|second meeting)\b/i, ask: "So, what do you want from me?", push: "Be exact. How much, or which introduction, and what will it change?",
        hint: "Ask for one exact thing, and say what it makes possible.", why: "Nobody can say yes to a vague request.", steps: ["What you want", "What it pays for", "By when"],
        ways: ["We are raising [amount] to [what it makes possible] by [date].", "I would like [an introduction or a meeting], because [reason]."] },
    ],
    done: "That was clear, and shorter than most. Send me the numbers, and let's find a time next week.",
    phrases: [["Today they have to", "Shows the problem as it is now"], ["So far", "Introduces proof without inflating it"], ["We are raising", "Makes the ask plain"]],
  },
  discovery: {
    acks: false,
    topics: [
      { says: /\b(?:how (?:do|does|did|are|is)|walk me|today|current\w*|at the moment|right now|process|what happens|tell me)\b/i, push: "You haven't asked how we work today. Would that help?",
        hint: "Ask how a booking happens today, before you offer anything.", why: "You can't fix a process you haven't seen.", steps: ["Thank them for the context", "Ask how it works now", "Then stop talking"],
        ways: ["Before I suggest anything, how does [one part of their work] happen today, from the first call?", "Could you walk me through [the last booking that went wrong]?"] },
      { says: /\b(?:cost\w*|lose|losing|how (?:much|many|often)|impact|no.?shows?|miss\w*|time|affect\w*|happens when)\b/i, ask: "Each clinic keeps its own paper register, and patients often call three times to book once. What else do you need?", push: "Ask me what it costs us. That's what keeps me awake.",
        hint: "Ask what the problem costs them.", why: "The cost is the reason to act, and it should come from them.", steps: ["Repeat what you heard", "Ask how often", "Ask what it costs"],
        ways: ["So [what you just heard]. How often do you lose a patient because of that?", "What does [the problem] cost you in a month, in time or money?"] },
      { says: /\b(?:who|decid\w+|decision|budget|when|deadline|approve|partner|involved|timeline|sign)\b/i, ask: "About one patient in five doesn't turn up. That's money, and it's empty chairs. So what now?", push: "You may want to know who else has a say in this.",
        hint: "Ask who decides, and by when.", why: "A good plan can still stop at someone you never met.", steps: ["Who else is involved", "The budget they have in mind", "When they want it working"],
        ways: ["Who else would need to agree to [the change]?", "Is there a budget or a date you are working towards, such as [date]?"] },
      { says: /\b(?:next|send|visit|meet|call|propos\w+|week|come (?:by|over)|start with|could we|follow up|tomorrow)\b/i, ask: "My partner signs anything above two lakh, and we've had two quotes already. What do you suggest?", push: "Tell me the next step. I'd like to leave with one.",
        hint: "Suggest one small step with a day attached.", why: "A small, dated step is easy to accept.", steps: ["One step", "Who should be there", "A day"],
        ways: ["Could I visit [one clinic] on [day], and then meet you both with a short plan?", "I'll send [what you'll send] by [day]. Shall we talk after that?"] },
    ],
    done: "That works for me. You asked more than you sold, and I noticed. I'll tell my partner to expect you.",
    phrases: [["Walk me through", "Invites a full answer"], ["What does that cost you", "Finds the reason to act"], ["Who else should be there", "Finds the other decision maker"]],
  },
  introduction: {
    acks: false,
    topics: [
      { says: /\b(?:i'm|i am|my name|name's|call me|i work|i study|i teach|i run|student|engineer|teacher|designer)\b/i, push: "Let's start small. What's your name, and what do you do?",
        hint: "Give your name and one line about what you do.", why: "They need something to call you, and somewhere to begin.", steps: ["Your name", "What you do", "One plain word about it"],
        ways: ["I'm [your name]. I [what you do] at [where].", "My name is [your name], and I spend most of my days [what you do]."] },
      { says: /\b(?:love|like|enjoy|from|grew up|weekends?|learning|play|cook\w*|music|read\w*|recently|favou?rite|hobby|because)\b/i, ask: "Nice to meet you. What do you do when you're not doing that?", push: "Give me one small thing I'd remember about you.",
        hint: "Share one particular thing, not a list.", why: "People remember a detail, not a summary.", steps: ["One interest", "A small detail", "Why you like it"],
        ways: ["On weekends I [what you do]. I started because [reason].", "I'm learning [something], and I'm still at the stage where [small detail]."] },
      { says: /\?|\b(?:what about you|how about you|and you|tell me about)\b/i, ask: "Oh, I like that. I moved here two months ago, so I'm still finding my places.", push: "You can ask me something too, you know.",
        hint: "Pick up something they said, and ask about it.", why: "A question shows interest better than a compliment.", steps: ["What they just told you", "One open question", "Then listen"],
        ways: ["You said [something they told you]. What made you choose that?", "What about you, what do you [do or enjoy]?"] },
    ],
    done: "This was easy, thank you. Come, let me introduce you to a few people.",
    phrases: [["I'm still learning", "Friendly and honest"], ["What about you?", "Hands the turn over"], ["How did you get into that?", "Keeps them talking"]],
  },
  misunderstanding: {
    acks: false,
    topics: [
      { says: /\b(?:sorry|an hour|waited|waiting|understand|must have|upset|angry|see why|horrible|unfair|frustrating)\b/i, push: "Do you know what that hour was like? I kept looking at every train.",
        hint: "Say what it was like for them, before you explain.", why: "An explanation sounds like an excuse until they feel heard.", steps: ["What happened to them", "How it must have been", "No “but”"],
        ways: ["You waited a whole hour, and I wasn't there. That must have been [how it was].", "I'm sorry you were left waiting. It must have been hard to [what they had to do], and I understand why you're upset."] },
      { says: /\b(?:thought|because|phone|battery|message\w*|meeting|late|traffic|confused|seven|six|wrong (?:day|time)|happened|mixed up)\b/i, ask: "Thank you. So what happened? I sent two messages.", push: "I'm listening. Just tell me what happened.",
        hint: "Tell it in order, and keep it short.", why: "Short and plain sounds true.", steps: ["What you believed", "What you did", "When you found out"],
        ways: ["I thought we had said [time or day]. I saw your messages only at [time].", "My [what went wrong], and I didn't [what you could have done]."] },
      { says: /\b(?:my (?:fault|mistake|part)|i should have|i'm sorry|apologi[sz]e|i was wrong|i didn't|on me|let you down)\b/i, ask: "Okay. I might have been unclear about the time too.", push: "Is there any part of this that was yours?",
        hint: "Own one thing, without a “but”.", why: "It lets the other person put it down.", steps: ["The part that was yours", "Plain words", "Stop there"],
        ways: ["I should have [what you should have done]. That part is on me.", "It was my mistake not to [what you missed]. I'm sorry."] },
      { says: /\b(?:next time|from now|will|let's|promise|call you|confirm|make it up|dinner|always|text you)\b/i, ask: "All right. What do we do so it doesn't happen again?", push: "Say one thing you'll do differently.",
        hint: "Offer one small promise you can keep.", why: "A small promise you keep repairs more than a large one.", steps: ["What you'll do", "When", "Ask if it works for them"],
        ways: ["Next time I'll [what you'll do] before I leave. Does that work for you?", "Let's [plan], and let me [how you'll make it up] this week."] },
    ],
    done: "Okay. I feel better. Thank you for not making it a fight. Shall we eat?",
    phrases: [["You were left waiting", "Says their side first"], ["That part is on me", "Owns it, without a “but”"], ["Does that work for you?", "Makes the plan a shared one"]],
  },
  audience: {
    acks: false,
    topics: [
      { says: /\b(?:yes|no|not (?:everyone|all|always)|you're right|fair|i'm sure|i'm not|honestly|most|short answer)\b/i, push: "Yes or no first, please. Will it work for everyone?",
        hint: "Answer in your first few words. Then explain.", why: "An audience hears a long start as avoiding the question.", steps: ["Yes, no, or mostly", "One reason", "Stop"],
        ways: ["The short answer is [yes, no or mostly]. It works for [group].", "No, not for everyone. It works best when [condition]."] },
      { says: /\b(?:because|study|data|we (?:saw|tested|tried|found)|for example|for instance|\d|evidence|research|case)\b/i, ask: "Where does that come from? Is there something behind it?", push: "One example would do. Where have you seen it work?",
        hint: "Give one source or one case, and say what it is.", why: "One clear case is worth more than three vague ones.", steps: ["The case", "What you saw", "What it shows"],
        ways: ["For example, with [who], we saw [what happened].", "It comes from [source], which looked at [what it covered]."] },
      { says: /\b(?:don't know|not sure|limit\w*|except|unless|haven't|depends|wouldn't work|fair point|can't say|too early)\b/i, ask: "I tried something like this, and it failed. When does it not work?", push: "Is there a case you're not sure about?",
        hint: "Say what you don't know, calmly.", why: "One honest limit makes the rest believable.", steps: ["The limit", "Why it exists", "What you'd need to know"],
        ways: ["I don't know yet whether it works for [group]. We haven't tested that.", "It would not work when [situation], because [reason]."] },
      { says: /\b(?:main|point|remember|so what|which is why|the idea|come back|start|takeaway|matters|message)\b/i, ask: "That's honest. So what should we take home from this?", push: "Finish it for me. What is the one thing to remember?",
        hint: "Return to your main idea in one sentence.", why: "People leave with the last clear thing you said.", steps: ["Link to the question", "Your main idea", "Stop talking"],
        ways: ["Which is why my main point is still [your main idea].", "If you remember one thing, let it be [your main idea]."] },
    ],
    done: "Thank you. I came in doubtful, and I'm leaving with a better question. That was a good answer.",
    phrases: [["The short answer is", "Answers before explaining"], ["I don't know yet", "Honest, and still in control"], ["Which brings me back to", "Returns to your point"]],
  },
};

export const isTalk = (id: ScenarioId): id is TalkId => id !== "interview" && id !== "offer" && id !== "own";
/** Which open topics a reply covers: at most two, and never two from one sentence. */
export function heardIn(id: TalkId, reply: string, open: readonly string[], all: readonly string[], fewest: number): string[] {
  const found: string[] = [], words = reply.trim().split(/\s+/).length;
  if (words < fewest) return found;
  for (const s of sentences(reply)) { const t = open.find((x) => !found.includes(x) && TALKS[id].topics[all.indexOf(x)]!.says.test(s)); if (t && found.length < 2) found.push(t); }
  return found;
}
