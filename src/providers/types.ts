import type { AssessRequest, Capabilities, Judgement, Language, ModelTurn, ScenarioState, SessionSettings, SpeechRequest } from "@/schemas";

export type RespondInput = { settings: SessionSettings; history: { user: string | null; character: string }[]; state: ScenarioState; reply: string };
export type TranscribeInput = { wav: ArrayBuffer; settings: Pick<SessionSettings, "scenarioId" | "language">; state: Pick<ScenarioState, "turn" | "topicsCovered"> };

export interface SpeechRecognizer { transcribe(i: TranscribeInput): Promise<{ text: string; languageCode: Language | null }> }
export interface CharacterModel { respond(i: RespondInput): Promise<ModelTurn> }
export interface Judge { assess(i: AssessRequest): Promise<Judgement[]> }
export interface SpeechSynth { capabilities(): Capabilities["voices"]; synthesize(i: SpeechRequest): Promise<ArrayBuffer> }

export type Providers = { source: "live" | "fixture"; recognizer: SpeechRecognizer; character: CharacterModel; judge: Judge; synth: SpeechSynth };
