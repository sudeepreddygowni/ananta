"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import p from "@/components/page.module.css";
import { Button, Notice, PlayButton, SourceLabel } from "@/components/ui";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { explainedInSample, htmlLang, LANGUAGE_CODES, languageName, nativeName, plan, sampledIn, whatWasTried } from "@/features/languages/registry";
import { describeVoice } from "@/features/languages/voices";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { useLatest } from "@/features/live/useLatest";
import { About, type Written } from "@/features/profile/About";
import { MicCheck } from "@/features/simulation/MicCheck";
import { newSession } from "@/features/simulation/session";
import { player } from "@/lib/player";
import { usePref } from "@/lib/prefs";
import { clipId, playRecording, recordingOf } from "@/lib/recordings";
import { getStore } from "@/lib/storage";
import { Language, type Difficulty, type InterviewKind, type Mode, type ScenarioId, type VoiceKey } from "@/schemas";
import { CATEGORIES, DIFFICULTIES, INTERVIEW_KINDS, MODES, openingLine, SCENARIOS, VOICE_MODES } from "./data";
import { RULES } from "./rules";
import s from "./Setup.module.css";

type Option<T> = { id: T; label: string; note?: ReactNode; lang?: string; aside?: ReactNode };
function Choice<T extends string>({ name, legend, options, value, onChange, wide, children }: { name: string; legend: string; value: T; onChange: (v: T) => void; options: Option<T>[]; wide?: number; children?: ReactNode }) {
  return (
    <fieldset className={s.group}>
      <legend>{legend}</legend>
      <div className={s.options} style={{ "--n": wide ?? options.length } as React.CSSProperties}>
        {options.map((o) => (
          <div key={o.id} className={s.option}>
            <label>
              <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
              <span className={s.name} lang={o.lang}>{o.label}</span>
              {o.note && <span className={s.note}>{o.note}</span>}
            </label>
            {o.aside}
          </div>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

export function Setup({ scenarioId }: { scenarioId: ScenarioId }) {
  const router = useRouter(), scenario = SCENARIOS[scenarioId], access = useAccess(), live = access.active, latest = useLatest(live);
  const usual = Language.safeParse(usePref("ananta.explain"));
  const [language, setLanguage] = useState<Language>("en-IN"), [answerIn, setAnswerIn] = useState<Language | null>(null), [explainIn, setExplainIn] = useState<Language | null>(null);
  const [who, setWho] = useState(scenario.characters[0]!.id), [kind, setKind] = useState<InterviewKind | "mine">("general"), [mode, setMode] = useState<Mode>("practice");
  const [chosenDifficulty, setDifficulty] = useState<Difficulty | null>(null), [voice, setVoice] = useState<VoiceKey>("stable");
  const [written, setWritten] = useState<(Written & { fits: string }) | null>(null), [agreed, setAgreed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const difficulty = chosenDifficulty ?? MODES.find((m) => m.id === mode)!.difficulty, person = scenario.characters.find((c) => c.id === who)!;

  // When live access ends, go back to choices the sample can play.
  const samples = sampledIn(scenarioId) as readonly Language[], open = (l: Language) => live || samples.includes(l), asked = explainIn ?? (usual.success ? usual.data : "en-IN");
  const spoken = open(language) ? language : "en-IN", answers = answerIn && open(answerIn) ? answerIn : spoken, explains = live || (explainedInSample(scenarioId) as readonly Language[]).includes(asked) ? asked : "en-IN";
  const can = plan({ scenarioId, language: spoken, inputLanguage: answers, explanationLanguage: explains }, live ? "live" : "fixture", voice, latest.languages), shut = voice === "latest" && latest.closed;
  // Questions written for one interviewer, language or patience do not fit another.
  const mine = scenarioId === "interview" && kind === "mine", fits = [spoken, who, difficulty, live].join(), ready = written?.fits === fits ? written : null;
  const stopFirst = <T,>(set: (v: T) => void) => (v: T) => { player.stop(); set(v); };

  const begin = async () => {
    setBusy(true); setError(null); player.stop();
    try {
      const { session, root } = newSession({ scenarioId, language: spoken, difficulty, characterId: who, voice, mode, ...(scenarioId === "interview" && { kind: kind === "mine" ? "general" : kind }), ...(mine && ready && { plan: ready.plan }), inputLanguage: answers, explanationLanguage: explains, source: live ? "live" : "fixture" });
      await (await getStore()).createSession(session, root);
      router.push(`/simulation/${session.id}`);
    } catch { setBusy(false); setError("The conversation couldn't be saved in this browser. Free some space or leave private browsing, then try again."); }
  };
  const heard = (id: string, speaker: "one" | "two") => {
    if (mine) return null; // their first line is written for this person, so nothing was recorded
    const line = { text: openingLine({ characterId: id, language: spoken, ...(scenarioId === "interview" && kind !== "mine" && { kind }) }), language: spoken, speaker };
    return recordingOf(line) && line;
  };

  return (
    <main id="main" tabIndex={-1} className={p.page}>
      <nav aria-label="You are here" className={s.crumbs}><Link href="/scenarios">Practise</Link><span aria-hidden="true">/</span><span>{CATEGORIES.find((c) => c.id === scenario.category)!.label}</span></nav>
      <h1 className={p.title}>{scenario.title}</h1>
      <p className={p.lead}>{scenario.summary}</p>
      <div className={s.split}>
        <div>
          <Choice name="character" legend="Who you'll talk to" value={who} onChange={stopFirst(setWho)} options={scenario.characters.map((c) => {
            const line = heard(c.id, c.speaker);
            return { id: c.id, label: c.name, note: <><b>{c.role}</b>{c.manner}</>, aside: (
              <div className={s.voice}>
                {line && <PlayButton small id={`voice-${clipId(line)}`} load={() => playRecording(line)} label={`${c.name.split(" ")[0]}'s first line`} />}
                <span>{describeVoice(spoken, c.speaker)}</span>
                {line ? <SourceLabel source="recorded" /> : <span className={s.silent}>{live ? "Speaks live" : "No recording here. You read their lines."}</span>}
              </div>) };
          })} />
          {scenarioId === "interview" && <Choice name="kind" legend="What kind of interview" value={kind} onChange={stopFirst(setKind)} wide={3} options={[...INTERVIEW_KINDS, { id: "mine" as const, label: "About your own work", note: "Questions from your CV and the job you want" }]} />}
          {mine && <About live={live} documents={!!access.documents} language={spoken} speaks={answers} characterId={who} difficulty={difficulty} written={ready} onWritten={(w) => setWritten(w && { ...w, fits })} />}
          <Choice name="language" legend="Language" value={spoken} onChange={stopFirst(setLanguage)} wide={4} options={LANGUAGE_CODES.filter(open).map((id) => ({ id, label: nativeName(id), lang: htmlLang(id), note: id === "en-IN" ? "Indian English" : id === "hi-en" ? "Mixed, as people speak" : languageName(id) }))}>
            {live ? <p className={s.hint}>{whatWasTried(spoken)}</p> : <p className={s.hint}>With a live model, also in {LANGUAGE_CODES.filter((l) => !open(l)).map((l, i) => <span key={l}>{i > 0 && ", "}<span lang={htmlLang(l)}>{nativeName(l)}</span></span>)}.</p>}
          </Choice>
          <div className={s.group}>
            <h2>Hints and feedback</h2>
            <div className={s.inline}><ExplainIn value={explains} onChange={setExplainIn} live={live} choices={live ? undefined : explainedInSample(scenarioId)} label="Hints and feedback in" /><p>{explainedInSample(scenarioId).length > 1 || live ? "It can be a different language from the conversation." : "English only in the sample of this conversation."}</p></div>
          </div>
          <Choice name="mode" legend="Help while you talk" value={mode} onChange={setMode} options={MODES} />
          <details className={s.more}>
            <summary>More choices</summary>
            <Choice name="difficulty" legend="How patient they are" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES} />
            <Choice name="voice" legend="Voice model" value={voice} onChange={stopFirst(setVoice)} options={latest.closed ? VOICE_MODES.map((v) => (v.id === "latest" ? { ...v, note: `The latest checkpoint of Sarvam's TTS model. ${latest.closed}` } : v)) : VOICE_MODES} />
            <div className={s.group}>
              <h2>Your language</h2>
              <div className={s.inline}><label><span>You answer in</span><select value={answers} onChange={(e) => setAnswerIn(e.target.value as Language)}>{LANGUAGE_CODES.filter(open).map((l) => <option key={l} value={l} lang={htmlLang(l)}>{nativeName(l)}</option>)}</select></label><p>You can answer in another language than the one they speak.</p></div>
            </div>
          </details>
        </div>

        <aside className={s.summary} aria-label="Before you begin">
          <p className={s.setting}>{scenario.setting} You&apos;ll talk to {person.name}.</p>
          <dl>
            <div><dt>Your goal</dt><dd>{scenario.goal}</dd></div>
            <div><dt>To cover</dt><dd>{RULES[scenarioId].topics.length} things, in up to {RULES[scenarioId].maxTurns} turns. Each one shows once you&apos;ve covered it.</dd></div>
          </dl>
          {access.available && (live ? <LiveAccess access={access} /> : <details className={s.access}><summary>Use live models</summary><LiveAccess access={access} /></details>)}
          {live ? (
            <>
              <p className={s.consent}><SourceLabel source="live">Live</SourceLabel> Your replies, typed or spoken, go to Sarvam AI to be written down, answered and judged. Don&apos;t use real names or private details. The voice you hear is made by AI. Ananta keeps no recording, and your conversation is saved only in this browser.</p>
              <label className={s.agree}><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I agree to send my replies to Sarvam AI</span></label>
            </>
          ) : (
            <div className={s.consent}><SourceLabel>Fixture</SourceLabel><p>A sample conversation that follows fixed rules. {mine ? "Its lines are made from your own words, so they have no recorded voice." : "The voices are real speech, recorded earlier with Sarvam's Bulbul."} Nothing goes to an AI provider.</p>
              <details><summary>If you speak your replies</summary><p>Your browser asks before it turns the microphone on. In the sample, the recording is checked and dropped, not transcribed. You can always type instead. Your conversation is saved only in this browser.</p></details></div>
          )}
          <MicCheck />
          {shut ? <p className={s.why}>Expressive simulation isn&apos;t open yet. Choose Fast conversation.</p> : !can.ok ? <p className={s.why}>{can.reason}</p> : can.note && <p className={s.why}>{can.note}</p>}
          {error && <Notice tone="error">{error}</Notice>}
          <div className={s.start}>
            <Button aria-describedby={(mine && !ready) || (live && !agreed) ? "begin-why" : undefined} onClick={begin} disabled={busy || !can.ok || !!shut || (live && !agreed) || (mine && !ready)} className={s.begin}>{busy ? "Opening" : "Begin conversation"}{!busy && <Icon name="arrow" />}</Button>
            {can.ok && !shut && (mine && !ready ? <p id="begin-why" className={s.why}>Write your questions to begin.</p> : live && !agreed && <p id="begin-why" className={s.why}>Tick the box above to begin.</p>)}
          </div>
        </aside>
      </div>
    </main>
  );
}
