"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Notice, SourceLabel, TextButton } from "@/components/ui";
import { htmlLang, LANGUAGE_CODES, nativeName } from "@/features/languages/registry";
import { characterOf } from "@/features/scenarios/data";
import { askCollect, askDescribe, askDocument, askPlan, CallError, type Via } from "@/lib/api";
import { getStore } from "@/lib/storage";
import type { DetailKind, Difficulty, InterviewPlan, Language, Source } from "@/schemas";
import { MAX_DETAILS, MAX_JOB, type DocumentResponse, type Found } from "@/schemas/profile";
import { isPrivate, KINDS, SURE, tidy, withoutContacts } from "./details";
import { SayIt } from "./SayIt";
import s from "./About.module.css";

type Row = Found & { id: string };
export type Written = { plan: InterviewPlan; source: Source };
type Props = { live: boolean; /** Real files may be read on this server. */ documents: boolean; language: Language; speaks: Language; characterId: string; difficulty: Difficulty; written: Written | null; onWritten: (w: Written | null) => void };

const MAX_BYTES = 4_000_000, TICKET = "ananta.reading", LOOKS = 6;
const ticket = { get: () => { try { return sessionStorage.getItem(TICKET); } catch { return null; } }, set: (t: string | null) => { try { if (t) sessionStorage.setItem(TICKET, t); else sessionStorage.removeItem(TICKET); } catch {} } };
const row = (f: Found): Row => ({ ...f, id: crypto.randomUUID() });

/**
 * The person's own details and the job they want. A document, a recording and typing all fill in the same list, and only what the
 * person has checked is used to write questions.
 */
export function About({ live, documents, language, speaks, characterId, difficulty, written, onWritten }: Props) {
  const [rows, setRows] = useState<Row[]>([]), [job, setJob] = useState(""), [checked, setChecked] = useState(false), [agreed, setAgreed] = useState(false), [paper, setPaper] = useState<Language>("en-IN");
  const [busy, setBusy] = useState<string | null>(null), [recording, setRecording] = useState(false), [problem, setProblem] = useState<string | null>(null), [note, setNote] = useState<string | null>(null), [heard, setHeard] = useState<string | null>(null);
  const [example, setExample] = useState<"file" | "voice" | null>(null), [waiting, setWaiting] = useState<string | null>(null), [kept, setKept] = useState(false);
  const here = useRef(true), group = useRef(""), list = useRef<HTMLUListElement>(null), first = characterOf("interview", characterId).name.split(" ")[0]!;
  const via = (): Via => (live ? { source: "live", conversation: (group.current ||= crypto.randomUUID()) } : { source: "fixture" });
  const may = !live || agreed, blocked = !!busy || recording || !may;

  useEffect(() => {
    here.current = true;
    void getStore().then((st) => st.getProfile()).then((p) => { if (here.current && p) { setRows((now) => (now.length ? now : p.details.map((d) => row({ ...d, confidence: null, page: null })))); setJob((now) => now || p.job); setKept(true); } }).catch(() => {});
    return () => { here.current = false; };
  }, []);
  // A page that was reloaded can still fetch a document that was already sent.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the ticket lives in the browser only, so the first render can't know it
  useEffect(() => { if (live) setWaiting(ticket.get()); }, [live]);

  const changed = () => { setChecked(false); onWritten(null); };
  const edit = (id: string, to: Partial<Found>) => { setRows((now) => now.map((r) => (r.id === id ? { ...r, ...to, confidence: null } : r))); changed(); };
  /** New details join the list. Nothing already there is replaced, and everything needs checking again. */
  const add = (found: Found[]) => { const next = tidy([...rows.filter((r) => r.text.trim()), ...found]); setRows((now) => next.map((d) => ({ ...d, id: now.find((r) => r.kind === d.kind && r.text === d.text)?.id ?? crypto.randomUUID() }))); changed(); return next.length < rows.length + found.length; };
  const fail = (e: unknown) => { if (here.current) setProblem(e instanceof CallError ? e.message : "That didn't work. Try again."); };
  const work = async (doing: string, job: () => Promise<void>) => { setBusy(doing); setProblem(null); setNote(null); try { await job(); } catch (e) { fail(e); } if (here.current) setBusy(null); };

  const settle = (r: DocumentResponse) => {
    if (r.status === "waiting") { ticket.set(r.ticket); if (here.current) setWaiting(r.ticket); return false; }
    ticket.set(null);
    if (!here.current) return true;
    setWaiting(null); setExample(r.source === "fixture" ? "file" : null);
    if (!r.details.length) { setNote("Nothing about your work was found in that file. Type your details, or say them."); return true; }
    const fewer = add(r.details);
    setNote([`Found ${r.details.length} details.`, r.partial && "Part of the file could not be read, so something may be missing.", fewer && "Repeated or private lines were left out."].filter(Boolean).join(" "));
    return true;
  };
  const collect = async (t: string) => {
    for (let i = 0; i < LOOKS && here.current; i++) {
      let r: DocumentResponse;
      try { r = await askCollect(t, via()); }
      catch (e) { if (e instanceof CallError && !e.retryable && e.code !== "unauthorised") { ticket.set(null); if (here.current) setWaiting(null); throw new CallError(e.code, e.code === "bad_input" ? "That reading has expired. Choose the file again if you still need it." : e.message, false); } throw e; }
      if (settle(r)) return;
      t = r.status === "waiting" ? r.ticket : t;
    }
  };
  const upload = (file: File) => work("Reading your file", async () => {
    if (file.size > MAX_BYTES) throw new CallError("bad_input", "That file is larger than 4 MB. Save a smaller copy, then try again.", false);
    const r = await askDocument(await file.arrayBuffer(), live ? paper : "en-IN", via());
    if (!settle(r) && r.status === "waiting") await collect(r.ticket);
  });
  const say = (wav: ArrayBuffer) => work("Listening to your recording", async () => {
    const r = await askDescribe(wav, speaks, via());
    if (!here.current) return;
    setExample(r.source === "fixture" ? "voice" : null); setHeard(r.heard);
    if (r.details.length) { add(r.details); setNote(`Found ${r.details.length} details.`); } else setNote("Your words are below, but they were not sorted into details. Add the ones you want.");
  });
  const addLine = () => { setRows((now) => [...now, row({ kind: now.length ? "project" : "role", text: "", confidence: null, page: null })]); changed(); requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>("li:last-child input")?.focus()); };
  const remove = (i: number) => { setRows((now) => now.filter((_, n) => n !== i)); changed(); requestAnimationFrame(() => (list.current?.querySelectorAll<HTMLInputElement>("li input")[Math.max(0, i - 1)] ?? document.getElementById("add-detail"))?.focus()); };
  const filled = rows.filter((r) => r.text.trim()), secret = filled.find((r) => isPrivate(r.text));
  const write = () => work("Writing your questions", async () => {
    const details = tidy(filled).map(({ kind, text }) => ({ kind, text })), wanted = withoutContacts(job).slice(0, MAX_JOB);
    const r = await askPlan({ language, characterId, difficulty, details, job: wanted }, via());
    await (await getStore()).saveProfile({ format: "ananta.profile", id: "profile", createdAt: new Date().toISOString(), details, job: wanted }).then(() => { if (here.current) setKept(true); }, () => {});
    if (here.current) onWritten(r);
  });
  const forget = () => work("Deleting your details", async () => { await (await getStore()).deleteProfile(); setRows([]); setJob(""); setHeard(null); setExample(null); setKept(false); changed(); setNote("Your details were deleted, also from past conversations. The words said in them stay until you delete the conversation."); });
  const sampleOnly = !live && language !== "en-IN", why = secret ? "Take out contact details, birth dates and family details first." : !filled.length ? "Add at least one detail first." : sampleOnly ? "In the sample, these questions are written in English only. Choose English above." : !may ? "Tick the box about Sarvam AI first." : !checked ? "Check your details, then tick the box." : null;

  return (
    <section className={s.about} aria-labelledby="about-h">
      <h2 id="about-h">What you want to be asked about</h2>
      <p className={s.lead}>Your work, study or projects. Start from your CV, say it aloud, or type it. You check every line before it is used.</p>
      {live && <label className={s.tick}><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>These details are mine, or I may use them, and I agree to send them to Sarvam AI. <small>Sarvam may keep what it receives for up to 45 days. Ananta keeps no copy of your file or recording.</small></span></label>}

      <div className={s.ways} role="group" aria-label="Ways to add details">
        {(!live || documents) && <label className={s.file} data-off={blocked || undefined}><input type="file" className="sr" accept="application/pdf,image/png,image/jpeg" disabled={blocked} aria-describedby="file-note" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />Choose your CV</label>}
        <SayIt disabled={!!busy || !may} onClip={(wav) => void say(wav)} onBusy={setRecording} />
        <Button id="add-detail" kind="secondary" disabled={!!busy || rows.length >= MAX_DETAILS} onClick={addLine}>Type a line</Button>
      </div>
      <p id="file-note" className={s.note}>{live && !documents ? "Reading a CV is not open yet. Say your details, or type them." : live ? "PDF, PNG or JPEG. Up to 2 pages and 4 MB. Your name and contact details are not used." : "PDF, PNG or JPEG, up to 2 pages. The sample checks the file, then drops it. It can't read files or listen, so it fills in an invented person for you to change."}</p>
      {live && documents && <label className={s.pick}><span>The CV is in</span><select value={paper} onChange={(e) => setPaper(e.target.value as Language)}>{LANGUAGE_CODES.map((l) => <option key={l} value={l} lang={htmlLang(l)}>{nativeName(l)}</option>)}</select></label>}

      {busy && <p role="status" className={s.busy}>{busy}{busy === "Reading your file" && waiting ? ". Longer files take a minute or two. You can reload this page and come back to it." : ""}</p>}
      {!busy && waiting && <Notice action={<Button kind="secondary" disabled={!may} onClick={() => void work("Reading your file", () => collect(waiting))}>Check again</Button>}>Your file is still being read. Checking again costs nothing.</Notice>}
      {problem && <Notice tone="error">{problem}</Notice>}
      {!busy && note && <p role="status" className={s.busy}>{note}</p>}
      {example && <p className={s.note}><SourceLabel>Fixture</SourceLabel> {example === "file" ? "These details are an invented example, not from your file." : "These words are an invented example, not what you said."} Change them to your own.</p>}
      {heard && <details className={s.heard}><summary>What was heard</summary><p lang={htmlLang(speaks)}>{heard}</p></details>}

      {rows.length > 0 && (
        <ul className={s.list} ref={list} aria-label="Your details">
          {rows.map((r, i) => {
            const unsure = r.confidence !== null && r.confidence < SURE, what = KINDS.find((k) => k.id === r.kind)!;
            return (
              <li key={r.id} data-unsure={unsure || undefined}>
                <select aria-label={`Kind of detail ${i + 1}`} value={r.kind} onChange={(e) => edit(r.id, { kind: e.target.value as DetailKind })}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
                <input type="text" aria-label={`Detail ${i + 1}`} aria-describedby={unsure ? `u-${r.id}` : undefined} maxLength={200} value={r.text} placeholder={what.example} onChange={(e) => edit(r.id, { text: e.target.value })} />
                <TextButton aria-label={`Remove detail ${i + 1}`} onClick={() => remove(i)}>Remove</TextButton>
                {unsure && <p id={`u-${r.id}`}>Hard to read{r.page ? ` on page ${r.page}` : ""}. Check this one.</p>}
              </li>
            );
          })}
        </ul>
      )}

      <div className={s.job}>
        <label htmlFor="job">The job you want</label>
        <p id="job-note" className={s.note}>Paste the job description. Your review then shows which of its needs your answers met. You can leave it empty.</p>
        <textarea id="job" rows={5} maxLength={MAX_JOB} value={job} aria-describedby="job-note" onChange={(e) => { setJob(e.target.value); onWritten(null); }} />
      </div>

      {filled.length > 0 && <label className={s.tick}><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>I&apos;ve checked these details and they are right</span></label>}
      <div className={s.write}>
        <Button kind={written ? "secondary" : "primary"} disabled={!!busy || recording || !!why} aria-describedby={why ? "write-why" : undefined} onClick={() => void write()}>{written ? "Write them again" : "Write my questions"}</Button>
        {why && <p id="write-why" className={s.note}>{why}</p>}
        {kept && <TextButton disabled={!!busy} onClick={() => void forget()}>Delete these details</TextButton>}
      </div>
      {kept && <p className={s.note}>Your details are saved only in this browser, for next time.</p>}

      {written && (
        <div className={s.ready} role="status">
          <p><b>{first} has {written.plan.questions.length} questions for you.</b> <SourceLabel source={written.source}>{written.source === "live" ? "Written by a model" : "Fixture questions"}</SourceLabel></p>
          {written.plan.requirements.length > 0 && <><p>Your review will look for these needs of the job:</p><ul>{written.plan.requirements.map((r) => <li key={r.id}>{r.text}</li>)}</ul></>}
          <details><summary>See the questions first</summary><ol lang={htmlLang(written.plan.language)}>{written.plan.questions.map((q) => <li key={q.text}>{q.text}</li>)}</ol></details>
        </div>
      )}
    </section>
  );
}
