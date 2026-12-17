"use client";

/* Live Loop-Breaker Terminal Simulation.
   Structure informed by 21st.dev "AI Terminal" (Kokonut UI, MIT): typed
   command row → progress hairline → auto-following output → footer with
   elapsed time + exit code, plus a polite live region. Rebuilt for our
   instrument language: telemetry header, guard toggle, breaker trip band. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { Ticker } from "@/components/ui/controls";

type Kind = "info" | "agent" | "fail" | "guard" | "trip" | "stderr" | "limit" | "dim";
type Ev = { d: number; kind: Kind; text: string; tokens?: number; loop?: number; trip?: boolean; limit?: boolean };

const COMMAND = 'claude "fix the failing auth test"';
const WINDOW_CAP = 1_400_000; // Claude Pro, Sonnet-eq tokens (indicative)
const BASE_USED = 0.34; // already 34% into the 5-hour window
const PROJECTED_EXTRA = 1_320_000; // 22 more turns × ~60k if left alone
const PROJECTED_USD = 5.4;

const EDIT = "Edit  src/auth/session.ts  (+3 −1)";
const TEST = "Bash  npm test -- auth  ✗ 1 failing · token.exp undefined";

const GUARDED: Ev[] = [
  { d: 350, kind: "info", text: "● sublessai guard  armed · hooks: PreToolUse, PostToolUseFailure · 0 API keys" },
  { d: 700, kind: "agent", text: EDIT, tokens: 38_000 },
  { d: 650, kind: "fail", text: TEST, tokens: 12_000 },
  { d: 350, kind: "guard", text: "  └ guard: failure signature a91f · 1/3", loop: 1 },
  { d: 700, kind: "agent", text: EDIT + "  ← identical", tokens: 44_000 },
  { d: 600, kind: "fail", text: TEST, tokens: 14_000 },
  { d: 350, kind: "guard", text: "  └ guard: repeat a91f · 2/3 · ctx 61k → 88k", loop: 2 },
  { d: 700, kind: "agent", text: EDIT + "  ← identical", tokens: 51_000 },
  { d: 400, kind: "guard", text: "  └ guard: repeat a91f · 3/3 · blocking next tool call", loop: 3 },
  { d: 450, kind: "trip", text: "PreToolUse ▸ Bash(npm test -- auth) → exit code 2", trip: true },
  { d: 500, kind: "stderr", text: 'stderr → agent: "Same patch failed 3×. Read src/auth/token.ts before editing."' },
  { d: 400, kind: "dim", text: "session preserved · projected loop: +22 turns ≈ 1.32M tokens avoided" },
];

const UNGUARDED: Ev[] = [
  { d: 350, kind: "dim", text: "○ no guard installed · agent running unattended" },
  { d: 600, kind: "agent", text: EDIT, tokens: 38_000 },
  { d: 550, kind: "fail", text: TEST, tokens: 12_000 },
  { d: 500, kind: "agent", text: EDIT, tokens: 44_000 },
  { d: 450, kind: "fail", text: TEST, tokens: 14_000 },
  { d: 400, kind: "agent", text: EDIT, tokens: 51_000 },
  { d: 350, kind: "fail", text: TEST, tokens: 16_000 },
  { d: 300, kind: "agent", text: EDIT + "   (turn 7)", tokens: 120_000 },
  { d: 260, kind: "fail", text: TEST, tokens: 20_000 },
  { d: 240, kind: "agent", text: EDIT + "   (turn 9)", tokens: 160_000 },
  { d: 220, kind: "fail", text: TEST, tokens: 24_000 },
  { d: 200, kind: "agent", text: EDIT + "   (turn 11)", tokens: 210_000 },
  { d: 500, kind: "limit", text: "✗ 5-hour usage limit reached · resets in 3h 41m", limit: true },
];

const lineClass: Record<Kind, string> = {
  info: "text-ink-dim",
  agent: "text-ink",
  fail: "text-ink-mute",
  guard: "text-signal",
  trip: "text-breaker",
  stderr: "text-ink-dim",
  limit: "text-breaker",
  dim: "text-ink-mute",
};

const prefix: Partial<Record<Kind, string>> = { agent: "agent", fail: "tool ", stderr: "hook " };

export function LoopTerminal() {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { amount: 0.35, once: true });

  const [guard, setGuard] = useState(true);
  const [run, setRun] = useState(0);
  const [typedRaw, setTyped] = useState(0);
  const [stepRaw, setStep] = useState(0);
  const [manualStart, setStarted] = useState(false);
  const script = guard ? GUARDED : UNGUARDED;
  // first run starts once the terminal scrolls into view
  const started = inView || manualStart;
  // reduced motion: render the completed transcript immediately
  const typed = reduce && started ? COMMAND.length : typedRaw;
  const step = reduce && started ? script.length : stepRaw;

  // typing + event clock
  useEffect(() => {
    if (!started || reduce) return;
    let t: ReturnType<typeof setTimeout>;
    if (typed < COMMAND.length) {
      t = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 500 : 28);
    } else if (step < script.length) {
      t = setTimeout(() => setStep((n) => n + 1), script[step].d);
    }
    return () => clearTimeout(t);
  }, [started, reduce, typed, step, script]);

  const restart = useCallback(() => {
    setTyped(0);
    setStep(0);
    setRun((r) => r + 1);
    setStarted(true);
  }, []);

  const shown = script.slice(0, step);
  const tele = useMemo(() => {
    const tokens = shown.reduce((a, e) => a + (e.tokens ?? 0), 0);
    const loop = shown.reduce((a, e) => (e.loop ? e.loop : a), 0);
    const tripped = shown.some((e) => e.trip);
    const limited = shown.some((e) => e.limit);
    const windowPct = limited ? 100 : Math.min(100, (BASE_USED + tokens / WINDOW_CAP) * 100);
    return { tokens, loop, tripped, limited, windowPct };
  }, [shown]);

  const done = step >= script.length && typed >= COMMAND.length;
  const running = started && typed >= COMMAND.length && !done;
  const savedPct = tele.tripped ? Math.min(100 - tele.windowPct, (PROJECTED_EXTRA / WINDOW_CAP) * 100) : 0;
  const lostPct = tele.limited ? 100 - BASE_USED * 100 : 0;

  // keep newest line in view
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [step, typed]);

  const status = tele.limited ? "COOLDOWN" : tele.tripped ? "TRIPPED" : tele.loop > 0 ? "WATCHING" : guard ? "ARMED" : "UNGUARDED";
  const statusColor =
    tele.limited || tele.tripped ? "text-breaker" : tele.loop > 0 ? "text-signal" : guard ? "text-ink" : "text-ink-mute";

  return (
    <div ref={rootRef} className="flex w-full flex-col">
      <motion.div
        animate={tele.tripped && !reduce ? { x: [0, 2, 0] } : { x: 0 }}
        transition={{ duration: 0.16 }}
        className={`flex flex-col border bg-graphite transition-colors duration-200 ${
          tele.tripped || tele.limited ? "border-breaker" : "border-hairline-strong"
        }`}
      >
        {/* telemetry header */}
        <div className="grid grid-cols-4 border-b border-hairline">
          {[
            {
              k: "5H win",
              v: (
                <span className={tele.windowPct > 85 ? "text-breaker" : tele.windowPct > 60 ? "text-signal" : "text-ink"}>
                  <Ticker value={tele.windowPct} />%
                </span>
              ),
            },
            { k: "Tokens", v: <Ticker value={tele.tokens / 1000} format={(v) => `${Math.round(v)}k`} /> },
            {
              k: "Loop",
              v: <span className={tele.loop >= 3 ? "text-breaker" : tele.loop > 0 ? "text-signal" : "text-ink"}>{guard ? `${tele.loop}/3` : "—"}</span>,
            },
            { k: "Status", v: <span className={statusColor}>{status}</span> },
          ].map((c, i) => (
            <div key={c.k} className={`flex min-w-0 flex-col gap-0.5 px-3 py-2.5 ${i < 3 ? "border-r border-hairline" : ""}`}>
              <span className="label-mono truncate text-ink-mute">{c.k}</span>
              <span className="truncate font-mono text-[13px] tnum">{c.v}</span>
            </div>
          ))}
        </div>
        {/* window bar */}
        <div className="relative h-[3px] overflow-hidden bg-obsidian" aria-hidden="true">
          <motion.div
            className={`absolute inset-y-0 left-0 ${tele.windowPct > 85 ? "bg-breaker" : tele.windowPct > 60 ? "bg-signal" : "bg-ink"}`}
            animate={{ width: `${tele.windowPct}%` }}
            transition={{ type: "spring", stiffness: 200, damping: 30 }}
          />
          {running ? (
            <motion.div
              className="absolute inset-y-0 w-16 bg-ink/40"
              animate={{ left: ["-10%", "100%"] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            />
          ) : null}
        </div>

        {/* command row */}
        <div className="flex min-h-11 items-center gap-2.5 border-b border-hairline px-3">
          <span className="label-mono shrink-0 border border-hairline px-1.5 text-ink-mute">~/api</span>
          <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink">
            <span className="text-ink-mute">❯ </span>
            {COMMAND.slice(0, typed)}
            {typed < COMMAND.length ? <span className="caret ml-px inline-block h-[14px] w-[7px] translate-y-[2px] bg-ink" /> : null}
          </code>
        </div>

        {/* output */}
        <div
          ref={bodyRef}
          data-lenis-prevent
          className="h-[300px] overflow-y-auto px-3 py-3 font-mono text-[12px] leading-[20px] sm:h-[320px]"
          aria-label="Simulated agent session output"
          role="log"
        >
          {shown.map((e, i) =>
            e.kind === "trip" || e.kind === "limit" ? (
              <motion.div
                key={`${run}-${guard}-${i}`}
                initial={{ scaleX: reduce ? 1 : 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
                className="my-1.5 origin-left border-l-2 border-breaker bg-breaker-wash px-2 py-1.5"
              >
                <div className="label-mono text-breaker">{e.kind === "trip" ? "■ Breaker tripped · loop detected" : "■ Quota exhausted"}</div>
                <div className="text-ink">{e.text}</div>
              </motion.div>
            ) : (
              <div key={`${run}-${guard}-${i}`} className={`whitespace-pre-wrap break-words ${lineClass[e.kind]}`}>
                {prefix[e.kind] ? <span className="mr-2 text-ink-mute select-none">{prefix[e.kind]}</span> : null}
                {e.text}
              </div>
            ),
          )}
          {running ? <span className="caret inline-block h-[14px] w-[7px] translate-y-[2px] bg-ink-dim" aria-hidden="true" /> : null}
        </div>

        {/* footer controls */}
        <div className="flex items-center justify-between gap-2 border-t border-hairline px-3 py-2">
          <button
            type="button"
            role="switch"
            aria-checked={guard}
            onClick={() => {
              setGuard((g) => !g);
              restart();
            }}
            className="group flex min-h-9 items-center gap-2.5 pr-1"
          >
            <span
              aria-hidden="true"
              className={`flex h-4 w-7 items-center border px-[2px] transition-colors ${
                guard ? "justify-end border-ink bg-ink" : "justify-start border-hairline-strong"
              }`}
            >
              <motion.span layout transition={{ type: "spring", stiffness: 700, damping: 40 }} className={`block size-2.5 ${guard ? "bg-obsidian" : "bg-ink-mute"}`} />
            </span>
            <span className="label-mono text-ink-dim group-hover:text-ink">Guard {guard ? "armed" : "off"}</span>
          </button>
          <span className="label-mono hidden text-ink-mute tnum sm:inline">
            {done ? (tele.tripped ? "exit 2 · blocked" : tele.limited ? "exit 1 · rate limited" : "exit 0") : running ? "running…" : "idle"}
          </span>
          <button
            type="button"
            onClick={restart}
            className="flex min-h-9 items-center gap-1.5 px-1 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink"
          >
            <ArrowCounterClockwise aria-hidden="true" className="size-3.5" /> Replay
          </button>
        </div>
      </motion.div>

      {/* savings readout */}
      <div className="grid grid-cols-2 border-x border-b border-hairline-strong">
        <div className={`flex flex-col gap-1 border-r border-hairline px-3 py-3 ${tele.limited ? "bg-breaker-wash" : tele.tripped ? "bg-signal-wash" : ""}`}>
          <span className={`label-mono ${tele.limited ? "text-breaker" : tele.tripped ? "text-signal" : "text-ink-mute"}`}>
            {tele.limited ? "Quota burned on loop" : "5H quota saved"}
          </span>
          <span className={`font-mono text-2xl ${tele.limited ? "text-breaker" : tele.tripped ? "text-signal" : "text-ink-mute"}`}>
            <Ticker value={tele.limited ? lostPct : savedPct} />%
          </span>
        </div>
        <div className={`flex flex-col gap-1 px-3 py-3 ${tele.limited ? "bg-breaker-wash" : tele.tripped ? "bg-signal-wash" : ""}`}>
          <span className={`label-mono ${tele.limited ? "text-breaker" : tele.tripped ? "text-signal" : "text-ink-mute"}`}>
            {tele.limited ? "API-eq. wasted" : "API-eq. saved"}
          </span>
          <span className={`font-mono text-2xl ${tele.limited ? "text-breaker" : tele.tripped ? "text-signal" : "text-ink-mute"}`}>
            <Ticker value={tele.tripped || tele.limited ? PROJECTED_USD : 0} format={(v) => `$${v.toFixed(2)}`} />
          </span>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {tele.tripped
          ? "Circuit breaker tripped: loop blocked with exit code 2. About 55 percent of the 5-hour window saved."
          : tele.limited
            ? "Without the guard, the loop exhausted the 5-hour usage limit."
            : ""}
      </p>

    </div>
  );
}
