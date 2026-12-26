"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HorizonMark } from "@/components/Logo";
import { ButtonLink, Confirm, Message } from "@/components/ui";
import { htmlLang } from "@/features/languages/registry";
import { LiveBar } from "@/features/prepare/LiveBar";
import { NO_STORAGE } from "@/features/sessions/useEarlier";
import { player, useClip } from "@/lib/player";
import { canHear, sayLine } from "@/lib/speech";
import { MAX_WORDS, type Check, type CheckLanguage, type Line, type Party, type Step } from "@/schemas/check";
import { answerView, asSaid, canApprove, isOpen, lastRound, messageNow, sideOf } from "./check";
import { Answer } from "./Answer";
import { blockers, readSide, unread } from "./facts";
import { Mark, type MarkName } from "./marks";
import { numbersIn } from "./numbers";
import { Actions, Btn, Draft, Kind, Languages, Note, Strip, Title, Trouble, Ways, Words } from "./pieces";
import { reply } from "./samples";
import { problemOf } from "./steps";
import { LIVE_USES, useCheck, type Open } from "./useCheck";
import { NAMES, say, type Word } from "./words";
import s from "./check.module.css";

type Who = Party | "both";
const OWNER: Record<Step, Who> = { confirm: "speaker", translate: "speaker", handover: "listener", listen: "listener", answer: "listener", own: "listener", result: "both", agreed: "both", open: "both", stopped: "both" };

export function CheckPage({ id }: { id: string }) {
  const x = useCheck(id);
  if (x.view === "loading") return <Message title="Opening">{null}</Message>;
  if (x.view === "blocked" || !x.c) return <Message title={x.view === "blocked" ? "This page can't open." : "This isn't here."}><p>{x.view === "blocked" ? NO_STORAGE : "It may have been deleted, or made in another browser."}</p><ButtonLink href="/check">Say it back</ButtonLink></Message>;
  return <Screens x={x} c={x.c} />;
}

function Screens({ x, c }: { x: Open; c: Check }) {
  const owner = OWNER[c.step], [picked, setPicked] = useState<{ owner: Who; l: CheckLanguage } | null>(null), [editing, setEditing] = useState(false), [removing, setRemoving] = useState(false);
  const own = owner === "listener" ? c.listener : c.speaker, of = [...new Set<CheckLanguage>(owner === "both" ? [c.speaker, c.listener] : [own, "en-IN"])], u = picked?.owner === owner && of.includes(picked.l) ? picked.l : own, o = u === c.speaker ? c.listener : c.speaker;
  const head = useRef<HTMLHeadingElement>(null), router = useRouter(), screen = `${c.step}${editing}`, shown = useRef(screen), { apply } = x;
  // A new screen starts at its top, and a screen reader reads its title first.
  useEffect(() => { if (shown.current === screen) return; shown.current = screen; player.stop(); window.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [screen]);
  useEffect(() => () => player.stop(), []);
  const change = (l: CheckLanguage) => setPicked({ owner, l }), done = c.step === "agreed" || c.step === "open" || c.step === "stopped", foreign = [u, own, ...(owner === "both" ? [o] : [])].some((l) => l !== "en-IN");
  const strip = <Strip mark={owner === "both" ? "two" : "one"} name={owner === "both" ? say("both", u) : `${say(owner, u)} · ${NAMES[own][u]}`} u={u} of={of} onPick={change} source={c.said.source} draft={foreign} onStop={done ? undefined : () => apply({ do: "stop" })} />;
  const words = useCallback((text: string, input: "voice" | "text") => apply({ do: "answer", side: sideOf(c.listener, text, input, [], c.said.source) }), [apply, c.listener, c.said.source]);
  const restart = <Btn kind="plain" onClick={() => router.push("/check")}>{say("restart", u)}</Btn>, remove = <Btn kind="plain" onClick={() => setRemoving(true)}>{say("remove", u)}</Btn>;

  const body = () => {
    if (editing) return <>{strip}<Restate c={c} u={u} x={x} head={head} onDone={() => setEditing(false)} /></>;
    switch (c.step) {
      case "confirm": return <>{strip}<Review c={c} u={u} x={x} head={head} onEdit={() => setEditing(true)} /></>;
      case "translate": return <>{strip}<Passing c={c} u={u} x={x} head={head} onEdit={() => setEditing(true)} /></>;
      case "handover": return <Handover c={c} u={u} of={of} foreign={foreign} head={head} onPick={change} onReady={() => apply({ do: "ready" })} onNo={() => apply({ do: "stop" })} />;
      case "listen": return <>{strip}<Listen c={c} u={u} x={x} head={head} /></>;
      case "answer": return <Answer key={c.round} view={answerView(c)} u={u} via={x.via} head={head} strip={strip} onWords={words} onAgain={() => apply({ do: "hearAgain" })} onUnsure={() => apply({ do: "notSure" })} onSample={() => c.sample && c.message && apply({ do: "answer", side: sideOf(c.listener, reply(c.sample, c.message.text, c.listener, c.round), "sample", [], "fixture") })} />;
      case "own": return <>{strip}<Title word="t6d" u={u} head={head} /><blockquote className={s.big} lang={htmlLang(c.listener)}>{c.draft?.text}</blockquote><Trouble word={x.problem} u={u} /><Actions><Btn kind="main" mark="check" disabled={x.busy} onClick={() => void x.share()}>{say(x.busy ? "busy" : x.problem ? "tryagain" : "yes6", u)}</Btn><Btn kind="plain" disabled={x.busy} onClick={() => apply({ do: "redo" })}>{say("redo", u)}</Btn></Actions></>;
      case "result": return <>{strip}<Result c={c} u={u} o={o} x={x} head={head} onEdit={() => setEditing(true)} /></>;
      case "agreed": return <>{strip}<Card c={c} u={u} o={o} head={head} /><Actions>{restart}{remove}</Actions></>;
      case "open": { const left = c.lines.filter(isOpen); return <>{strip}<div className={s.head}><Mark name="ask" size={28} /><Title word="notconf" u={u} other={o} head={head} /></div><p className={s.lead}>{say("p9", u)}</p>
        {left.length > 0 && <><h2>{say("stillopen", u)}</h2><ul className={s.parts}>{left.map((l) => <li key={l.id}><Mark name={l.said?.kind ?? "ask"} /><span className={s.k}>{l.said ? <Kind fact={l.said} u={u} l={c.speaker} /> : say("other", u)}</span><b>{reason(l, u)}</b></li>)}</ul></>}<Actions><Btn kind="main" onClick={() => apply({ do: "goBack" })}>{say("resume", u)}</Btn>{restart}{remove}</Actions></>; }
      case "stopped": return <>{strip}<Title word="tstop" u={u} other={o} head={head} /><p className={s.lead}>{say("pstop", u)}</p><Actions><Btn kind="main" onClick={() => apply({ do: "goBack" })}>{say("resume", u)}</Btn>{restart}{remove}</Actions></>;
    }
  };
  return (
    <main id="main" tabIndex={-1} className={s.look} data-who={c.step === "handover" ? "handover" : owner}>
      {c.said.source === "live" && !x.live.on && c.step !== "handover" && <LiveBar live={x.live} uses={LIVE_USES} />}
      <div className={s.view} data-who={owner} data-step={c.step} lang={htmlLang(u)}>{x.unsaved && <Trouble word="unsaved" u={u} />}{body()}</div>
      <div lang={htmlLang(u)}><Confirm open={removing} title={say("removeq", u)} confirm={say("remove", u)} keep={say("keepit", u)} onClose={() => setRemoving(false)} onConfirm={() => { setRemoving(false); void x.remove().then(() => router.push("/check"), () => {}); }}><p>{say("removep", u)}</p></Confirm></div>
    </main>
  );
}
type Part = { c: Check; u: CheckLanguage; head: React.RefObject<HTMLHeadingElement | null> };
const reason = (l: Line, u: CheckLanguage) => say(l.why ? `why_${l.why}` : l.verdict === "missing" ? "notback" : "r_diff", u);

/** The speaker looks at the parts that were found. A part that isn't clear is named, and stops here. */
function Review({ c, u, x, head, onEdit }: Part & { x: Open; onEdit: () => void }) {
  const r = readSide(c.said), stop = blockers(r), left = unread(r), ok = canApprove(c.said);
  return <><Title word="t3" u={u} head={head} /><p className={s.lead}>{say("p3", u)}</p><blockquote lang={htmlLang(c.speaker)}>{c.said.text}</blockquote>
    <ul className={s.parts}>{asSaid(c.said.text, c.said.facts, (f) => f.quote).map((f) => <li key={f.id}><Mark name={f.kind} /><span className={s.k}><Kind fact={f} u={u} l={c.speaker} /></span><b lang={htmlLang(c.speaker)}>{f.quote}</b></li>)}</ul>
    {stop.length > 0 && <Note stop alert><b>{say("stuck", u)}</b><ul>{stop.map((b, i) => <li key={i}>{b.quote && <><q lang={htmlLang(c.speaker)}>{b.quote}</q>: </>}{say(`why_${b.why}`, u)}</li>)}</ul></Note>}
    {ok && left.length > 0 && <p className={s.fine}><b>{say("unread", u)}.</b> {say("unreadp", u)} <span lang={htmlLang(c.speaker)}>{left.join(", ")}</span></p>}
    <Trouble word={x.problem} u={u} />
    <Actions>{ok && <Btn kind="main" mark="check" disabled={x.busy} onClick={() => void x.approve()}>{say("yes3", u)}</Btn>}<Btn kind={ok ? "plain" : "main"} onClick={onEdit}>{say("change", u)}</Btn></Actions></>;
}
/** Between the two people. It is passed by itself when every part was found again, and stops when one wasn't. */
function Passing({ c, u, x, head, onEdit }: Part & { x: Open; onEdit: () => void }) {
  if (x.busy) return <><Title word="t4" u={u} head={head} /><p className={s.lead} role="status">{say("busy", u)}</p></>;
  const t = x.changed, lines = t?.lines ?? [];
  return <><Title word="t4" u={u} head={head} />{t && <><blockquote lang={htmlLang(c.listener)}>{t.message.text}</blockquote><p className={s.verdict} role="alert"><Mark name="differ" /><span>{say("p4bad", u)}</span></p>
    <ul className={s.parts}>{lines.map((l) => <li key={l.id} data-v={l.verdict}><Mark name={l.said?.kind ?? "ask"} /><span className={s.k}>{l.said ? <Kind fact={l.said} u={u} l={c.speaker} /> : say("other", u)}<small>{say(isOpen(l) ? "changed" : "kept", u)}{l.why && `. ${say(`why_${l.why}`, u)}`}</small></span><b><span lang={htmlLang(c.speaker)}>{l.said?.quote ?? "–"}</span>{isOpen(l) && <> → <span lang={htmlLang(c.listener)}>{l.heard?.quote ?? "?"}</span></>}</b></li>)}</ul></>}
    <Trouble word={x.problem} u={u} /><Actions><Btn kind="main" onClick={onEdit}>{say("change", u)}</Btn>{x.problem !== "cant4" && <Btn kind="plain" onClick={() => void x.pass()}>{say(t || x.problem ? "tryagain" : "dotranslate", u)}</Btn>}</Actions></>;
}
function Restate({ c, u, x, head, onDone }: Part & { x: Open; onDone: () => void }) {
  const [text, setText] = useState(c.said.text);
  return <><Title word="fixsaid" u={u} head={head} /><Words label={say("yourwords", u)} language={c.speaker} value={text} max={MAX_WORDS} bad={!!x.problem} onChange={setText} /><p className={s.fine}>{say("safe", u)}</p><Trouble word={x.problem} u={u} />
    <Actions><Btn kind="main" disabled={x.busy || !text.trim()} onClick={() => void x.restate(text).then((ok) => { if (ok) onDone(); })}>{say(x.busy ? "busy" : "usewords", u)}</Btn><Btn kind="plain" disabled={x.busy} onClick={onDone}>{say("back", u)}</Btn></Actions></>;
}
function Handover({ c, u, of, foreign, head, onPick, onReady, onNo }: Part & { of: CheckLanguage[]; foreign: boolean; onPick: (l: CheckLanguage) => void; onReady: () => void; onNo: () => void }) {
  return <><p className={s.pass} lang={htmlLang(c.speaker)}><Mark name="phone" size={24} /><span>{say("give", c.speaker)}</span></p>{(foreign || c.speaker !== "en-IN") && <Draft u={u} />}
    <div className={s.mid}><h1 ref={head} tabIndex={-1}>{say("t5", u)}</h1><p>{say("p5", u)}</p></div>
    <p className={s.calm}>{say("c5", u)}</p>{c.said.source === "live" && <p className={s.fine}>{say("sent", u)}</p>}<Languages u={u} of={of} onPick={onPick} />
    <Actions><Btn kind="main" onClick={onReady}>{say("ready", u)}</Btn><Btn kind="plain" onClick={onNo}>{say("notnow", u)}</Btn></Actions></>;
}
function Listen({ c, u, x, head }: Part & { x: Open }) {
  const text = messageNow(c), line = { text, language: c.listener, voice: "stable" as const, delivery: "neutral" as const, settings: {} }, key = `${c.id}:${c.round}`, clip = useClip(key), on = clip?.status === "playing" || clip?.status === "loading", [no, setNo] = useState<Word | null>(null), { via } = x;
  return <><Title word="t6" u={u} head={head} /><blockquote className={s.big} lang={htmlLang(c.listener)}>{text}</blockquote>
    {via && canHear(line, via) ? <Ways><Btn kind="ghost" mark={on ? "done" : "sound"} onClick={() => { setNo(null); if (on) player.pause(); else void player.play(key, () => sayLine(c.id, line, via)).catch((e) => setNo(problemOf(e))); }}>{say(clip?.status === "loading" ? "busy" : on ? "pause" : "play", u)}</Btn></Ways> : <p className={s.fine}>{say(via ? "novoice" : "err_closed", u)}</p>}
    <Trouble word={no} u={u} /><Actions><Btn kind="main" onClick={() => x.apply({ do: "putAway" })}>{say("putaway", u)}</Btn></Actions></>;
}

/** The number alone, when a part has exactly one and nothing about it is in doubt. */
const figure = (quote: string, l: CheckLanguage) => { const n = numbersIn(quote, l); return n.length === 1 && !n[0]!.clock ? String(n[0]!.value) : null; };
function Value({ line, side, l }: { line: Line; side: "said" | "heard"; l: CheckLanguage }) {
  const f = line[side]; if (!f) return null;
  const big = (f.kind === "size" || f.kind === "quantity") && (side === "said" || !["two", "rough"].includes(line.why ?? "")) ? figure(f.quote, l) : null;
  return big ? <><strong className={s.v} data-huge={big.length <= 3 || undefined}>{big}</strong><q lang={htmlLang(l)}>{f.quote}</q></> : <strong className={s.v} lang={htmlLang(l)}>{f.quote}</strong>;
}
/** One open part: what was said, and what came back. Solid and dashed edges, words and places carry the meaning, not colour alone. */
function Gap({ l, c, u, o, onSame }: { l: Line; c: Check; u: CheckLanguage; o: CheckLanguage; onSame: (who: Party) => void }) {
  return <article className={s.gap}><h2><Mark name={l.said?.kind ?? "ask"} /><span>{l.said ? <Kind fact={l.said} u={u} l={c.speaker} /> : say("other", u)}{o !== u && <small lang={htmlLang(o)}>{say(l.said ? `k_${l.said.kind}` : "other", o)}</small>}</span>{l.why && <em>{say(`why_${l.why}`, u)}</em>}</h2>
    <div className={s.pair}><div><span>{say("said", u)}</span>{l.said ? <Value line={l} side="said" l={c.speaker} /> : <strong className={s.v} data-none>–</strong>}</div>
      <div data-back><span>{say("heard", u)}</span>{l.why === "help" ? <strong className={s.v} data-none lang={htmlLang(c.listener)}>{say("unsure", c.listener)}</strong> : l.heard ? <Value line={l} side="heard" l={c.listener} /> : <strong className={s.v} data-none>{say("notback", u)}</strong>}</div></div>
    {l.why === "score" && <div className={s.means}>{(["speaker", "listener"] as const).map((who) => <div key={who} lang={htmlLang(c[who])}><span>{say(who, c[who])}</span><Btn kind="ghost" mark={l.meant.includes(who) ? "check" : undefined} aria-pressed={l.meant.includes(who)} onClick={() => onSame(who)}>{say("means", c[who])}</Btn></div>)}</div>}</article>;
}
/** Both look at one screen. What matched stays folded away, and both agree here, each in their own language. */
function Result({ c, u, o, x, head, onEdit }: Part & { o: CheckLanguage; x: Open; onEdit: () => void }) {
  const open = c.lines.filter(isOpen), same = asSaid(c.said.text, c.lines.filter((l) => !isOpen(l)), (l) => l.said?.quote), differs = open.some((l) => l.verdict === "different"), last = lastRound(c), key: Word = !open.length ? "r_same" : differs ? "r_diff" : "r_open", { apply } = x;
  const chain: [Word, Word][] = [["l1", "byspeaker"], ["l2", "byspeaker"], ["l3", c.speaker === c.listener ? "notneeded" : "byrule"], ["l4", "notchecked"], ["l5", "cantknow"], ["l6", c.heard.length ? "bylistener" : "cantknow"], ["l7", open.length ? "opened" : "bothlook"]];
  return <><p className={s.fine}>{say("held", u)}</p><div className={s.head} data-key={key}><Mark name={open.length ? (differs ? "differ" : "ask") : "check"} size={28} /><Title word={key} u={u} other={o} head={head} /></div>
    {open.map((l) => <Gap key={l.id} l={l} c={c} u={u} o={o} onSame={(who) => apply({ do: "sameMeaning", id: l.id, who })} />)}
    {same.length > 0 && <details className={s.fold} open={!open.length}><summary><Mark name="check" /><span><b>{same.length}</b> {say("matched", u)}</span></summary><ul className={s.parts}>{same.map((l) => <li key={l.id}><Mark name={l.said!.kind} /><span className={s.k}><Kind fact={l.said!} u={u} l={c.speaker} />{l.cleared && <small>{say("together", u)}</small>}</span><b lang={htmlLang(c.speaker)}>{l.said!.quote}</b></li>)}</ul></details>}
    {open.length > 0 && last && <Note stop><b>{say("t9", u)}.</b> {say("p9", u)}</Note>}
    {!open.length ? <><h2>{say("t10", u)}{o !== u && <small lang={htmlLang(o)}>{say("t10", o)}</small>}</h2><div className={s.sign}>{(["speaker", "listener"] as const).map((who) => { const l = c[who], yes = c.agreed[who]; return <section key={who} lang={htmlLang(l)}><h3>{say(who, l)}<small>{NAMES[l][l]}</small></h3><Btn kind={yes ? "done" : "main"} mark={yes ? "check" : undefined} aria-pressed={yes} onClick={() => apply({ do: "agree", who })}>{say("agree", l)}</Btn><Btn kind="plain" onClick={() => apply({ do: "disagree" })}>{say("disagree", l)}</Btn></section>; })}</div></>
      : <Actions>{!last && <Btn kind="main" onClick={() => apply({ do: "clarify" })}>{say("clear", u)}</Btn>}<Btn kind={last ? "main" : "plain"} onClick={() => apply({ do: "leaveOpen" })}>{say("leave", u)}</Btn></Actions>}
    <details className={s.fold}><summary>{say("notright", u)}</summary><Ways><Btn kind="ghost" mark="edit" onClick={onEdit}>{say("fixsaid", u)}</Btn>{c.heard.length > 0 && <Btn kind="ghost" mark="edit" onClick={() => apply({ do: "fixAnswer" })}>{say("fixheard", u)}</Btn>}</Ways></details>
    <details className={s.fold}><summary>{say("chain", u)}</summary><p>{say("chainp", u)}</p><ol className={s.chain}>{chain.map(([a, b]) => <li key={a} data-s={b}><b>{say(a, u)}</b><span>{say(b, u)}</span></li>)}</ol></details></>;
}
function Card({ c, u, o, head }: Part & { o: CheckLanguage }) {
  const at = new Date(c.updatedAt).toLocaleString(u, { dateStyle: "medium", timeStyle: "short" });
  return <article className={s.sheet}><header><div><Title word="card" u={u} other={o} head={head} /><p>{NAMES[c.speaker][u]}, {NAMES[c.listener][u]} · {at}</p></div><HorizonMark /></header>
    <dl>{asSaid(c.said.text, c.lines, (l) => l.said?.quote).map((l) => { const theirs = c.message?.facts.find((f) => f.id === l.id); return <div key={l.id}><dt><Mark name={l.said!.kind as MarkName} /><span><Kind fact={l.said!} u={u} l={c.speaker} /></span></dt><dd><span lang={htmlLang(c.speaker)}>{l.said!.quote}</span>{theirs && c.listener !== c.speaker && <small lang={htmlLang(c.listener)}>{theirs.quote}</small>}{l.cleared && <em>{say("together", u)}</em>}</dd></div>; })}</dl>
    <footer><p><Mark name="check" />{say("speaker", u)}</p><p><Mark name="check" />{say("listener", u)}</p></footer><p className={s.fine}>{say("disc", u)} {say("kept_here", u)}</p></article>;
}
