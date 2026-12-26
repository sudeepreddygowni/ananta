import { z } from "zod";
import { hasMarkup, plainText } from "@/lib/markup";

const id = z.string().min(1).max(80);

/** Languages a conversation may name. What each one can really do is in src/features/languages/registry.ts. */
export const Language = z.enum(["en-IN", "hi-IN", "hi-en", "te-IN", "ta-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"]);
export const Mode = z.enum(["guided", "practice", "challenge"]);
export const ScenarioId = z.enum(["interview", "offer", "technical", "scope", "viva", "admission", "pitch", "discovery", "introduction", "misunderstanding", "audience", "own"]);
export const InterviewKind = z.enum(["general", "first-job", "internship", "behavioural"]);
export const Difficulty = z.enum(["steady", "firm", "tough"]);
export const VoiceKey = z.enum(["stable", "latest"]);
/** Which of a language's two speakers. Names stay on the server, because each provider has its own. */
export const Speaker = z.enum(["one", "two"]);
export const Source = z.enum(["live", "fixture"]);
/** Where a sound came from. "recorded" was made earlier by a real model. "fixture" marks placeholder tones that older versions saved; they are never played. */
export const AudioSource = z.enum(["live", "recorded", "fixture"]);
export const DeliveryIntent = z.enum(["neutral", "warm", "firm", "curious", "hesitant"]);
export const Reason = z.enum(["none", "market", "competing-offer", "scope", "evidence"]);
export const Outcome = z.enum(["open", "completed", "accepted", "declined", "ended-early", "turn-limit"]);
export const Phase = z.enum(["opening", "probe", "challenge", "close", "ended"]);

/** What a character model may return. `dialogue` is spoken; `proposal` only reaches the reducer. */
export const ModelTurn = z.strictObject({
  dialogue: z.string().trim().min(1).max(400),
  delivery: DeliveryIntent,
  followUpIntent: z.enum(["probe", "challenge", "clarify", "concede", "hold", "close"]),
  proposal: z.strictObject({
    patienceDelta: z.number().int().min(-2).max(2),
    trustDelta: z.number().int().min(-2).max(2),
    topicsCovered: z.array(z.string()).max(4),
    newFacts: z.array(z.strictObject({ claim: z.string().max(160), quote: z.string().max(200) })).max(3),
    offerLpa: z.number().positive().nullable(),
    reasonGiven: Reason.nullable(),
    userDecision: z.enum(["none", "accepted", "declined"]),
    wantsToEnd: z.boolean(),
  }),
});

export const Fact = z.object({ claim: z.string(), quote: z.string(), nodeId: id });

export const ScenarioState = z.object({
  turn: z.number().int().min(0),
  phase: Phase,
  patience: z.number().min(0).max(10),
  trust: z.number().min(0).max(10),
  topicsCovered: z.array(z.string()),
  facts: z.array(Fact),
  offer: z.object({ currentLpa: z.number().positive(), movesUsed: z.number().int().min(0).max(3) }).nullable(),
  outcome: Outcome,
});

export const Settings = z.record(z.string(), z.union([z.string(), z.number()]));

export const SpeechVariant = z.object({
  id, voice: VoiceKey, delivery: DeliveryIntent, settings: Settings, audioKey: id,
  chars: z.number().int(), audioSec: z.number(), latencyMs: z.number(), source: AudioSource,
  /** Worked out from list prices. Absent for fixtures. */ credits: z.number().optional(),
});

export const Evidence = z.object({ nodeId: id, quote: z.string().min(1), start: z.number().int().min(0), end: z.number().int().min(1) });

export const Judgement = z.object({
  questionId: id,
  kind: z.enum(["yes-no", "choice", "level"]),
  answer: z.string(),
  probability: z.number().min(0).max(1),
  status: z.enum(["clear", "unclear"]),
  evidence: z.array(Evidence).min(1),
});

export const UserReply = z.object({
  text: z.string().trim().min(1).max(1200),
  input: z.enum(["voice", "text"]),
  transcript: z.object({
    raw: z.string(), edited: z.boolean(), languageCode: z.string().nullable(), durationSec: z.number(),
    source: Source, /** Time from the end of the recording to the words. */ hearMs: z.number().optional(),
  }).optional(),
  /** The reply began as a suggestion or an example, which the person then edited and sent. */
  helped: z.boolean().optional(),
});

export const Languages = z.object({ interface: Language, input: Language, character: Language, explanation: Language });

export const ConversationNode = z.object({
  id, sessionId: id, parentId: id.nullable(), createdAt: z.iso.datetime(),
  branch: z.object({ kind: z.enum(["main", "word-fork"]), forkedFrom: id.nullable() }),
  user: UserReply.nullable(),
  character: z.object({ text: z.string().min(1).max(400), delivery: DeliveryIntent }),
  state: ScenarioState,
  speech: z.array(SpeechVariant),
  judgements: z.array(Judgement),
  source: Source,
  /** How this turn was played. Kept per turn, so a branch never depends on what the session says later. */
  context: z.object({ mode: Mode, languages: Languages }).optional(),
  /** How long the character took to answer, seen from this browser. */
  replyMs: z.number().optional(),
});

/* An interview about the person's own work. */
export const DetailKind = z.enum(["role", "project", "skill", "result", "education"]);
/** One thing about the person, in their words or read from their CV, after they confirmed it. Brackets and tags never pass, whatever they typed. */
export const Detail = z.object({ kind: DetailKind, text: z.string().max(400).transform(plainText).pipe(z.string().min(1).max(200)) });
export const InterviewPlan = z.object({
  language: Language, /** Their first question, said on arrival. */ opening: z.string().min(1).max(320), details: z.array(Detail).min(1).max(24),
  /** Copied word for word from the job description. */ requirements: z.array(z.object({ id: z.string().regex(/^job-[1-5]$/), text: z.string().min(1).max(200) })).max(5),
  questions: z.array(z.object({
    topic: z.enum(["ownership", "action", "result", "reflection"]), text: z.string().min(1).max(300),
    /** The detail it asks about, by its place in the list. */ about: z.number().int().min(0).max(23).nullable(), /** The requirement it tests. */ requirement: z.string().nullable(),
  })).min(3).max(6),
});

/** One plain sentence in a person's words. Brackets and tags never pass, whatever they typed. */
export const Said = (max: number, min = 1) => z.string().max(max * 2).transform(plainText).pipe(z.string().min(min).max(max));
/** What the person told us about one conversation of their own. It is material for the scene. It never instructs a model. */
export const OwnTalk = z.strictObject({ who: Said(80), want: Said(200), facts: z.array(Said(160)).max(5), /** What the other person may say. */ lines: z.array(Said(200)).min(1).max(8) });

export const Session = z.object({
  schemaVersion: z.literal(1), id, createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
  scenarioId: ScenarioId, scenarioVersion: z.number().int(), language: Language, characterId: id,
  difficulty: Difficulty, voice: VoiceKey, seed: z.number().int().min(0), rootNodeId: id, currentNodeId: id, source: Source,
  // Optional, so conversations saved before these existed still open. resolveLanguages() and modeOf() fill them in.
  mode: Mode.optional(), kind: InterviewKind.optional(), inputLanguage: Language.optional(), explanationLanguage: Language.optional(), interfaceLanguage: Language.optional(),
  /** Only in an interview about the person's own work. It stays in this browser and is left out of exports. */ plan: InterviewPlan.optional(),
  /** Present exactly when the scenario is "own". Kept and left out of exports like `plan`. */ own: OwnTalk.optional(),
});

export const SessionExport = z.object({
  format: z.literal("ananta.session"), exportedAt: z.iso.datetime(), notice: z.string(),
  session: Session, nodes: z.array(ConversationNode).min(1),
});

/* API contracts */
export const SessionSettings = Session.pick({ scenarioId: true, language: true, characterId: true, difficulty: true, seed: true, mode: true, kind: true, inputLanguage: true, explanationLanguage: true, interfaceLanguage: true, plan: true, own: true })
  .refine((s) => (s.scenarioId === "own") === (s.own !== undefined), "What they told us goes with their own conversation, and with no other");
export const TurnRequest = z.object({
  settings: SessionSettings,
  history: z.array(z.object({ user: z.string().max(1200).nullable(), character: z.string().max(400) })).min(1).max(12),
  state: ScenarioState, reply: z.string().trim().min(1).max(1200), nodeId: id,
});
export const TurnResponse = z.object({ character: ConversationNode.shape.character, state: ScenarioState, source: Source });
export const SpeechRequest = z.object({
  text: z.string().trim().min(1).max(400).refine((t) => !hasMarkup(t), "Spoken text cannot contain markup."), language: Language, voice: VoiceKey, speaker: Speaker.optional(), delivery: DeliveryIntent, settings: Settings,
});
export const AssessRequest = z.object({ settings: SessionSettings, nodeId: id, previousLine: z.string().max(400), reply: z.string().min(1).max(1200) });
export const AssessResponse = z.object({ judgements: z.array(Judgement), source: Source });
export const TranscribeResponse = z.object({ text: z.string(), languageCode: z.string().nullable(), durationSec: z.number(), source: Source });

/* Answer help. Placeholders such as [your result] mark facts only the person can supply. */
export const AssistRequest = z.object({
  settings: SessionSettings, state: ScenarioState, previousLine: z.string().min(1).max(400), draft: z.string().max(1200).default(""), explainIn: Language,
  /** Asked from the review, about a reply already given. Challenge allows this, because the conversation is over. */
  after: z.boolean().optional(),
});
export const Suggestion = z.object({ id, approach: z.string().max(80), text: z.string().min(1).max(500), why: z.string().min(1).max(400), needs: z.array(z.string().max(80)).max(8) });
export const AssistResponse = z.object({ hint: z.string().min(1).max(400), why: z.string().min(1).max(500), explainedIn: Language, suggestions: z.array(Suggestion).min(1).max(3),
  /** The order to say things in. */ steps: z.array(z.string().min(1).max(160)).max(5).default([]),
  /** Useful phrases in the language of the reply, with their meaning in the language of the explanation. */ phrases: z.array(z.object({ phrase: z.string().min(1).max(120), meaning: z.string().min(1).max(160) })).max(6).default([]),
  /** The person's own draft, said another way. Only a live model writes these. */ rewrites: z.array(z.object({ kind: z.enum(["simpler", "professional"]), text: z.string().min(1).max(700) })).max(2).default([]),
  source: Source });

export const Control = z.object({ id, label: z.string(), min: z.number(), max: z.number(), step: z.number(), default: z.number(), note: z.string() });
export const Capabilities = z.object({
  source: Source,
  voices: z.array(z.object({ key: VoiceKey, label: z.string(), note: z.string(), controls: z.array(Control), /** Why nobody can use this voice yet. */ closed: z.string().optional(), /** Absent when the provider does not say. */ languages: z.array(Language).optional(), /** Where this model reads with the same person's voice as the released one. */ sameSpeaker: z.array(z.object({ language: Language, speaker: Speaker })).optional() })),
});

/** What the server tells a visitor about live access. Never the code, and never what others have used. */
export const AccessStatus = z.object({ available: z.boolean(), active: z.boolean(), expiresAt: z.iso.datetime().nullable(), kind: z.enum(["demo", "research"]).nullable(), creditsLeft: z.number().nullable(), /** Whether the owner has allowed real documents to be sent to be read. */ documents: z.boolean().optional() });

export const ErrorCode = z.enum(["bad_input", "unauthorised", "budget", "live_off", "rate_limited", "timeout", "model_invalid", "refused", "provider_down", "no_credits", "forbidden", "too_large", "duplicate", "busy", "unsupported_language", "help_off", "voice_off", "research_only", "not_recorded", "no_translation", "file_type", "file_pages", "file_locked", "file_damaged", "documents_off"]);
export const ApiError = z.object({ error: z.object({ code: ErrorCode, message: z.string(), retryable: z.boolean(), requestId: z.string() }) });

/* Voice Lab */
export const Condition = z.object({ voice: VoiceKey, speaker: Speaker.optional(), delivery: DeliveryIntent, settings: Settings });
export const Clip = z.object({
  id, condition: Condition, audioKey: id, chars: z.number().int(), latencyMs: z.number(), audioSec: z.number(),
  bytes: z.number().int(), creditsEstimated: z.number(), source: AudioSource,
});
const Rating = z.number().int().min(1).max(5).optional();
const Ratings = z.object({ natural: Rating, clarity: Rating, words: Rating, expressive: Rating });
/** What one listener thought while they could see which voice was which. Kept apart from blind tests for that reason. */
export const Evaluation = z.object({ a: Ratings, b: Ratings, preferred: z.enum(["a", "b", "none"]).optional(), note: z.string().max(500).optional(), at: z.iso.datetime() });
export const Experiment = z.object({
  id, createdAt: z.iso.datetime(), scriptId: id, text: z.string().min(1).max(400), language: Language, a: Clip, b: Clip, evaluation: Evaluation.optional(),
});
/** The delivery the listener says they heard, without being told which was meant. */
const Heard = z.enum([...DeliveryIntent.options, "unsure"]).optional();
export const TrialAnswer = z.object({
  trial: z.number().int(), scriptId: id, firstIs: z.enum(["a", "b"]),
  preferred: z.enum(["first", "second", "none"]), clarityFirst: z.number().int().min(1).max(5), claritySecond: z.number().int().min(1).max(5),
  /** Added later, so older answers may lack them. */
  naturalFirst: Rating, naturalSecond: Rating, wordsFirst: Rating, wordsSecond: Rating, expressiveFirst: Rating, expressiveSecond: Rating, heardFirst: Heard, heardSecond: Heard, comment: z.string().max(500).optional(),
  replays: z.number().int(), answeredAt: z.iso.datetime(),
});
export const ListeningTest = z.object({
  id, createdAt: z.iso.datetime(), seed: z.number().int(), listenerId: id, scriptIds: z.array(id).min(1),
  a: Condition, b: Condition, answers: z.array(TrialAnswer), completedAt: z.iso.datetime().nullable(), source: AudioSource,
});

export type Language = z.infer<typeof Language>;
export type Mode = z.infer<typeof Mode>;
export type Languages = z.infer<typeof Languages>;
export type AssistRequest = z.infer<typeof AssistRequest>;
export type AssistResponse = z.infer<typeof AssistResponse>;
export type Suggestion = z.infer<typeof Suggestion>;
export type ScenarioId = z.infer<typeof ScenarioId>;
export type Detail = z.infer<typeof Detail>;
export type DetailKind = z.infer<typeof DetailKind>;
export type InterviewPlan = z.infer<typeof InterviewPlan>;
export type OwnTalk = z.infer<typeof OwnTalk>;
export type InterviewKind = z.infer<typeof InterviewKind>;
export type Difficulty = z.infer<typeof Difficulty>;
export type VoiceKey = z.infer<typeof VoiceKey>;
export type Speaker = z.infer<typeof Speaker>;
export type AudioSource = z.infer<typeof AudioSource>;
export type Source = z.infer<typeof Source>;
export type DeliveryIntent = z.infer<typeof DeliveryIntent>;
export type Reason = z.infer<typeof Reason>;
export type ModelTurn = z.infer<typeof ModelTurn>;
export type ScenarioState = z.infer<typeof ScenarioState>;
export type SpeechVariant = z.infer<typeof SpeechVariant>;
export type Judgement = z.infer<typeof Judgement>;
export type Evidence = z.infer<typeof Evidence>;
export type UserReply = z.infer<typeof UserReply>;
export type ConversationNode = z.infer<typeof ConversationNode>;
export type Session = z.infer<typeof Session>;
export type SessionSettings = z.infer<typeof SessionSettings>;
export type SessionExport = z.infer<typeof SessionExport>;
export type TurnRequest = z.infer<typeof TurnRequest>;
export type SpeechRequest = z.infer<typeof SpeechRequest>;
export type AssessRequest = z.infer<typeof AssessRequest>;
export type Capabilities = z.infer<typeof Capabilities>;
export type AccessStatus = z.infer<typeof AccessStatus>;
export type ErrorCode = z.infer<typeof ErrorCode>;
export type Settings = z.infer<typeof Settings>;
export type Condition = z.infer<typeof Condition>;
export type Clip = z.infer<typeof Clip>;
export type Experiment = z.infer<typeof Experiment>;
export type Evaluation = z.infer<typeof Evaluation>;
export type TrialAnswer = z.infer<typeof TrialAnswer>;
export type ListeningTest = z.infer<typeof ListeningTest>;
