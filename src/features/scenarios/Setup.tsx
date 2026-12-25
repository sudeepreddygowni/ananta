"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import { outcomeSentence } from "@/features/review/outcome";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { EXPLAINED_IN, INDIAN_LANGUAGES, htmlLang, isPlayable, LANGUAGE_CODES, languageName, nativeName, plan, supportLevel, whatWasTried } from "@/features/languages/registry";
import { LiveAccess } from "@/features/live/LiveAccess";
import { useAccess } from "@/features/live/useAccess";
import { useLatest } from "@/features/live/useLatest";
import { MicCheck } from "@/features/simulation/MicCheck";
import { newSession } from "@/features/simulation/session";
import { getStore } from "@/lib/storage";
import type { Difficulty, InterviewKind, Language, Mode, ScenarioId, Session, VoiceKey } from "@/schemas";
import { characterOf, DIFFICULTIES, INTERVIEW_KINDS, LANGUAGES, MODES, SCENARIOS, VOICE_MODES } from "./data";
import s from "./Setup.module.css";

/** Documented for voice, but with no written lines yet. */
const LATER = INDIAN_LANGUAGES.filter((l) => supportLevel(l.code) === "voice" && !isPlayable(l.code as Language)).map((l) => l.name);

type Row = { session: Session; line: string; open: boolean };

function Choice<T extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; value: T; onChange: (v: T) => void; options: { id: T; label: string; note: string; lang?: string }[] }) {
  return (
    <fieldset className={s.row}>
      <legend className={s.legend}>{legend}</legend>
      <div className={s.options} data-four={options.length === 4 || undefined}>
        {options.map((o) => (
          <label key={o.id} className={s.option}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className={s.name} lang={o.lang}>{o.label}</span>
            <span className={s.note}>{o.note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Setup({ initial }: { initial: ScenarioId }) {
  const router = useRouter();
  const [scenarioId, setScenario] = useState<ScenarioId>(initial);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [mode, setMode] = useState<Mode>("practice");
  const [chosenDifficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [answerIn, setAnswerIn] = useState<Language | null>(null);
  const [explainIn, setExplainIn] = useState<Language>("en-IN");
  const [chosen, setChosen] = useState<Record<ScenarioId, string>>({ interview: "meera", offer: "kavya" });
  const [kind, setKind] = useState<InterviewKind>("general");
  const [voice, setVoice] = useState<VoiceKey>("stable");
  const [agreed, setAgreed] = useState(false);
  const access = useAccess(), live = access.active, latest = useLatest(live);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<Row[] | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const scenario = SCENARIOS[scenarioId], who = characterOf(scenarioId, chosen[scenarioId]);
  const difficulty = chosenDifficulty ?? MODES.find((m) => m.id === mode)!.difficulty;

  // When live access ends, go back to choices the fixtures can play.
  const spoken = live || isPlayable(language) ? language : "en-IN", answers = answerIn && (live || isPlayable(answerIn)) ? answerIn : spoken;
  const explains = live || EXPLAINED_IN.includes(explainIn as (typeof EXPLAINED_IN)[number]) ? explainIn : "en-IN";
  const can = plan({ language: spoken, inputLanguage: answers, explanationLanguage: explains }, live ? "live" : "fixture", voice, latest.languages);
  const shut = voice === "latest" && latest.closed;
  const languages = live ? LANGUAGE_CODES.map((id) => LANGUAGES.find((l) => l.id === id) ?? { id, label: languageName(id), native: nativeName(id), note: languageName(id) }) : LANGUAGES;
  useEffect(() => {
    let live = true;
    void (async () => {
      const store = await getStore();
      const rows = await Promise.all((await store.listSessions()).map(async (session): Promise<Row[]> => {
        const found = await store.getSession(session.id);
        const at = found?.nodes.find((n) => n.id === session.currentNodeId) ?? found?.nodes[0];
        return at ? [{ session, line: at.state.turn ? outcomeSentence(session.scenarioId, at.state) : "Not started.", open: at.state.outcome === "open" }] : [];
      }));
      if (live) setEarlier(rows.flat());
    })().catch(() => { if (live) { setEarlier([]); setError("This browser won't let the page store data, so a conversation can't be saved. Private windows often do this."); } });
    return () => { live = false; };
  }, []);

  const begin = async () => {
    setBusy(true); setError(null);
    try {
      const { session, root } = newSession({ scenarioId, language: spoken, difficulty, characterId: chosen[scenarioId], voice, mode, ...(scenarioId === "interview" && { kind }), inputLanguage: answers, explanationLanguage: explains, source: live ? "live" : "fixture" });
      await (await getStore()).createSession(session, root);
      router.push(`/simulation/${session.id}`);
    } catch { setBusy(false); setError("The conversation couldn't be saved in this browser. Free some space or leave private browsing, then try again."); }
  };
  const remove = async () => {
    if (!removing) return;
    await (await getStore()).deleteSession(removing.session.id);
    setEarlier((r) => r?.filter((x) => x !== removing) ?? null);
    setRemoving(null);
  };

  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <h1 className={s.title}>Which conversation are you dreading?</h1>
      <fieldset className={s.scenarios}>
        <legend className="sr">Conversation</legend>
        {Object.values(SCENARIOS).map((x) => (
          <label key={x.id} className={s.scenario}>
            <input type="radio" name="scenario" value={x.id} checked={scenarioId === x.id} onChange={() => setScenario(x.id)} />
            <span className={s.big}>{x.title}</span>
            <span className={s.about}>{x.summary}</span>
          </label>
        ))}
      </fieldset>

      <div className={s.setup}>
        {access.available && <div className={s.access}><LiveAccess access={access} /></div>}
        {scenarioId === "interview" && <Choice name="kind" legend="What kind" value={kind} onChange={setKind} options={INTERVIEW_KINDS} />}
        <Choice name="language" legend="Language" value={spoken} onChange={setLanguage} options={languages.map((l) => ({ id: l.id as Language, label: l.native, note: l.note, lang: htmlLang(l.id) }))} />
        {live && <p className={s.tried}>{whatWasTried(spoken)}</p>}
        <div className={s.row}>
          <p className={s.legend}>Feedback</p>
          <div className={s.languages}><ExplainIn value={explains} onChange={setExplainIn} live={live} label="Hints and feedback in" /><p>It can be a different language from the conversation.</p></div>
        </div>
        <Choice name="mode" legend="Help" value={mode} onChange={setMode} options={MODES} />
        <details className={s.more}>
          <summary>More choices</summary>
          <Choice name="character" legend="With" value={chosen[scenarioId]} onChange={(id) => setChosen((c) => ({ ...c, [scenarioId]: id }))}
            options={scenario.characters.map((c) => ({ id: c.id, label: c.name, note: `${c.role}. ${c.manner}` }))} />
          <Choice name="difficulty" legend="They are" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES} />
          <Choice name="voice" legend="Voice" value={voice} onChange={setVoice} options={latest.closed ? VOICE_MODES.map((v) => (v.id === "latest" ? { ...v, note: `Sarvam's latest TTS model. ${latest.closed}` } : v)) : VOICE_MODES} />
          <div className={s.row}>
            <p className={s.legend}>You</p>
            <div className={s.languages}>
              <label><span>You answer in</span>
                <select value={answers} onChange={(e) => setAnswerIn(e.target.value as Language)}>{languages.map((l) => <option key={l.id} value={l.id}>{l.native}</option>)}</select>
              </label>
              {!live && <p>{LATER.slice(0, -1).join(", ")} and {LATER.at(-1)} conversations need a live model, so they are not open yet.</p>}
            </div>
          </div>
        </details>
        <div className={s.start}>
          <div>
            <p className={s.setting}>{scenario.setting} You&apos;ll talk to {who.name}, {who.role.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}. {scenario.goal}</p>
            {live ? (
              <>
                <p className={s.consent}><SourceLabel source="live">Live</SourceLabel> Your replies, typed or spoken, go to Sarvam AI to be written down, answered and judged. Don&apos;t use real names or private details. The voice you hear is made by AI. Ananta keeps no recording, and your conversation is saved only in this browser.</p>
                <label className={s.agree}><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I agree to send my replies to Sarvam AI</span></label>
              </>
            ) : <p className={s.consent}><SourceLabel>Fixture</SourceLabel> This version runs on fixed rules. The voices are real speech, recorded earlier with Sarvam&apos;s Bulbul, and not made as you talk. You can type every reply. If you choose to speak, your browser asks before it turns the microphone on, and the recording is checked and dropped, not transcribed. Nothing goes to an AI provider. Your conversation is saved only in this browser.</p>}
            <MicCheck />
            {shut ? <p className={s.consent}>Expressive simulation isn&apos;t open yet. Choose Fast conversation.</p> : !can.ok ? <p className={s.consent}>{can.reason}</p> : can.note && <p className={s.consent}>{can.note}</p>}
          </div>
          <Button aria-describedby={live && !agreed ? "begin-why" : undefined} onClick={begin} disabled={busy || !can.ok || !!shut || (live && !agreed)} className={s.begin}>{busy ? "Opening" : "Begin conversation"}</Button>
          {live && !agreed && can.ok && !shut && <p id="begin-why" className={s.why}>Tick the box above to begin.</p>}
        </div>
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <section className={s.earlier} aria-labelledby="earlier">
        <h2 id="earlier">Earlier conversations</h2>
        {earlier === null ? <p className="quiet">Looking in this browser</p> : earlier.length === 0 ? <p className="quiet">Conversations you practise will appear here.</p> : (
          <ul>
            {earlier.map((r) => (
              <li key={r.session.id}>
                <div>
                  <p className="label">{SCENARIOS[r.session.scenarioId].title} with {characterOf(r.session.scenarioId, r.session.characterId).name}</p>
                  <p className={s.line}>{r.line}</p>
                  <time className="data quiet" dateTime={r.session.updatedAt}>{new Date(r.session.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</time>
                </div>
                <div className={s.actions}>
                  <Link href={`/simulation/${r.session.id}`}>{r.open ? "Continue" : "Open"}</Link>
                  <Link href={`/review/${r.session.id}`}>Review</Link>
                  <TextButton onClick={() => setRemoving(r)}>Delete</TextButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Confirm open={!!removing} title="Delete this conversation?" confirm="Delete conversation" onConfirm={remove} onClose={() => setRemoving(null)}>
        <p>Every turn, branch and audio clip in it will be removed from this browser. There is no other copy.</p>
      </Confirm>
    </main>
  );
}
