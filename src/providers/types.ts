import type { DescribeResponse, Found, PlanRequest, TranslateRequest } from "@/schemas/profile";
import type { Fact, FactsRequest, MatchRequest } from "@/schemas/check";
import type { LinesRequest, LinesResponse } from "@/schemas/prepare";
import type { AssessRequest, InterviewPlan, AssistRequest, AssistResponse, Capabilities, Judgement, Language, ModelTurn, ScenarioState, SessionSettings, SpeechRequest } from "@/schemas";

/** What the gateway gives a provider call, and what it must hear back so credits are counted correctly. */
export type CallContext = {
  /** Aborts when the time limit passes or the visitor leaves. */
  signal: AbortSignal;
  /** A name for this attempt, for providers that promise not to do the same work twice. */
  key?: string;
  /** Call this just before the request leaves. Before it, nothing can have been billed. */
  sending(): void;
  /** The cost worked out from the provider's own usage figures. */
  report(usage: { milli: number }): void;
  /** Facts about the answer. Warnings may quote private names, so only their number is logged. */
  note?(facts: { providerRequestId?: string; warnings?: string[]; /** How a model's answer went wrong. Never what it said. */ answer?: "rescued" | "empty" | "cut-off" | "unreadable" | "echo" | "repeat" | "figure" | "against the rules" }): void;
};

export type RespondInput = { settings: SessionSettings; history: { user: string | null; character: string }[]; state: ScenarioState; reply: string };
/** `language` is the one the person speaks. */
export type TranscribeInput = { wav: ArrayBuffer; durationSec: number; settings: Pick<SessionSettings, "scenarioId" | "language">; state: Pick<ScenarioState, "turn" | "topicsCovered"> };

export interface SpeechRecognizer { transcribe(i: TranscribeInput, ctx?: CallContext): Promise<{ text: string; languageCode: Language | null }> }
export interface CharacterModel { respond(i: RespondInput, ctx?: CallContext): Promise<ModelTurn> }
export interface Judge { assess(i: AssessRequest, ctx?: CallContext): Promise<Judgement[]> }
export interface SpeechSynth { capabilities(): Capabilities["voices"]; synthesize(i: SpeechRequest, ctx?: CallContext): Promise<ArrayBuffer> }
/** Suggests how to answer. It never sends anything, and never states a fact about the person that they did not give. */
export interface AnswerAssistant { suggest(i: AssistRequest, ctx?: CallContext): Promise<Omit<AssistResponse, "source">> }
/** Puts one line into another language. The caller keeps the original beside it. */
export interface Translator { translate(i: TranslateRequest, ctx?: CallContext): Promise<string> }
export type ReadResult = { status: "done"; details: Found[]; partial: boolean } | { status: "waiting"; job: string };
/** Reads a document that was checked and counted beforehand. `collect` comes back for one that took too long, and sends nothing new. */
export interface DocumentReader {
  read(i: { bytes: ArrayBuffer; type: "application/pdf" | "image/png" | "image/jpeg"; pages: number; language: Language }, ctx?: CallContext): Promise<ReadResult>;
  collect(job: string, ctx?: CallContext): Promise<ReadResult>;
}
/** Turns one recording about the person's work into details they can check. */
export interface Describer { describe(i: { wav: ArrayBuffer; durationSec: number; language: Language }, ctx?: CallContext): Promise<Omit<DescribeResponse, "source">> }
/** Writes the questions for one person's interview, from what they confirmed and nothing else. */
export interface InterviewPlanner { plan(i: PlanRequest, ctx?: CallContext): Promise<InterviewPlan> }
/** Suggests what the other person might say in one conversation of the person's own. */
export interface HardLineWriter { find(s: LinesRequest, ctx?: CallContext): Promise<LinesResponse["lines"]> }

/** Copies the parts of one sentence that can be compared. It sees one side only, and code checks every part against the sentence. */
export interface FactFinder { find(i: FactsRequest, ctx?: CallContext): Promise<{ facts: Fact[]; dropped: number }> }
/** How likely two phrases are to name the same thing. It never decides: a pair without an answer stays open. */
export interface Matcher { match(i: MatchRequest, ctx?: CallContext): Promise<{ id: string; probability: number }[]> }

export type Providers = { source: "live" | "fixture"; recognizer: SpeechRecognizer; character: CharacterModel; judge: Judge; synth: SpeechSynth; assistant: AnswerAssistant; translator: Translator; reader: DocumentReader; describer: Describer; planner: InterviewPlanner; lines: HardLineWriter; facts: FactFinder; matcher: Matcher };
