"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Confirm, Notice, SourceLabel, TextButton } from "@/components/ui";
import { outcomeSentence } from "@/features/review/outcome";
import { ExplainIn } from "@/features/languages/ExplainIn";
import { INDIAN_LANGUAGES, isPlayable, supportLevel } from "@/features/languages/registry";
import { newSession } from "@/features/simulation/session";
import { getStore } from "@/lib/storage";
import type { Difficulty, Language, Mode, ScenarioId, Session } from "@/schemas";
import { characterOf, DIFFICULTIES, LANGUAGES, MODES, SCENARIOS } from "./data";
import s from "./Setup.module.css";

/** Documented for voice, but with no written lines yet. */
const LATER = INDIAN_LANGUAGES.filter((l) => supportLevel(l.code) === "voice" && !isPlayable(l.code as Language)).map((l) => l.name);

type Row = { session: Session; line: string; open: boolean };

function Choice<T extends string>({ name, legend, options, value, onChange }: { name: string; legend: string; value: T; onChange: (v: T) => void; options: { id: T; label: string; note: string; lang?: string }[] }) {
  return (
    <fieldset className={s.row}>
      <legend className={s.legend}>{legend}</legend>
      <div className={s.options}>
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<Row[] | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const scenario = SCENARIOS[scenarioId], who = characterOf(scenarioId, chosen[scenarioId]);
  const difficulty = chosenDifficulty ?? MODES.find((m) => m.id === mode)!.difficulty;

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
      const { session, root } = newSession({ scenarioId, language, difficulty, characterId: chosen[scenarioId], voice: "stable", mode, inputLanguage: answerIn ?? language, explanationLanguage: explainIn });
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
        <Choice name="language" legend="In" value={language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ id: l.id, label: l.native, note: l.note, lang: l.id === "en-IN" ? undefined : "hi" }))} />
        <Choice name="mode" legend="Help" value={mode} onChange={setMode} options={MODES} />
        <details className={s.more}>
          <summary>More choices</summary>
          <Choice name="character" legend="With" value={chosen[scenarioId]} onChange={(id) => setChosen((c) => ({ ...c, [scenarioId]: id }))}
            options={scenario.characters.map((c) => ({ id: c.id, label: c.name, note: `${c.role}. ${c.manner}` }))} />
          <Choice name="difficulty" legend="They are" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES} />
          <div className={s.row}>
            <p className={s.legend}>You</p>
            <div className={s.languages}>
              <label><span>You answer in</span>
                <select value={answerIn ?? language} onChange={(e) => setAnswerIn(e.target.value as Language)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.native}</option>)}</select>
              </label>
              <ExplainIn value={explainIn} onChange={setExplainIn} />
              <p>Hints and feedback can be in a different language from the conversation. {LATER.slice(0, -1).join(", ")} and {LATER.at(-1)} conversations need a live model, so they are not open yet.</p>
            </div>
          </div>
        </details>
        <div className={s.start}>
          <div>
            <p className={s.setting}>{scenario.setting} You&apos;ll talk to {who.name}, {who.role.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}. {scenario.goal}</p>
            <p className={s.consent}><SourceLabel>Fixture</SourceLabel> This version runs on fixed rules, with tones in place of voices. You can type every reply. If you choose to speak, your browser asks before it turns the microphone on, and the recording is checked and dropped, not transcribed. Nothing goes to an AI provider. Your conversation is saved only in this browser.</p>
          </div>
          <Button onClick={begin} disabled={busy} className={s.begin}>{busy ? "Opening" : "Begin conversation"}</Button>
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
