"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowRight } from "@phosphor-icons/react";
import { healJson } from "@/lib/heal";
import { PRESETS, fmtPct, predict, type Asset } from "@/lib/predict";

type ModId = "breaker" | "predictor" | "cache" | "json";

const MODULES: { id: ModId; n: string; name: string; line: string; specs: [string, string][]; body: string }[] = [
  {
    id: "breaker",
    n: "01",
    name: "Native Agent Circuit Breaker",
    line: "Hard-blocks repetitive tool loops & context bloat",
    body: "Registers as a native hook in Claude Code (~/.claude/settings.json) and Codex CLI (~/.codex/hooks.json). Every tool call is fingerprinted locally; when the same failure signature repeats, the guard returns exit code 2 and feeds the agent a corrective message instead of letting it burn another turn.",
    specs: [
      ["Integration", "Native hooks · localhost proxy in v0.2"],
      ["API keys", "None required"],
      ["Overhead", "~60 ms per tool call, fails open"],
      ["Default trip", "3 identical failures or 8 repeats"],
    ],
  },
  {
    id: "predictor",
    n: "02",
    name: "Pre-Flight Model & Quota Predictor",
    line: "Forecasts 5-hour / weekly burn before you hit Enter",
    body: "Classifies the task, estimates token volume from scope, and matches it against the plans and keys you already own — then recommends the single best model plus a cheaper fallback, with calibrated burn ranges instead of false precision.",
    specs: [
      ["Inputs", "Task · scope · owned plans/keys"],
      ["Outputs", "Model, fallback, 5H %, weekly %, $ eq."],
      ["Runs", "sublessai predict \"…\" · or this page"],
      ["Calibration", "±20–48% band by scope"],
    ],
  },
  {
    id: "cache",
    n: "03",
    name: "Automatic Prompt-Cache Optimizer",
    line: "Reorders static vs dynamic blocks for 50–90% cache discounts",
    body: "Flags cache-busting dynamic prefixes (timestamps, random IDs, per-turn state) and moves them behind the stable system prompt, tool schemas and repo map — so the provider's prompt cache actually hits.",
    specs: [
      ["Detects", "Timestamps, UUIDs, volatile env blocks"],
      ["Providers", "Anthropic · OpenAI · OpenAI-compatible"],
      ["Typical gain", "50–90% off cached input tokens"],
      ["Status", "Roadmap · v0.3"],
    ],
  },
  {
    id: "json",
    n: "04",
    name: "Zero-Cost JSON Self-Healer",
    line: "Repairs malformed JSON locally in milliseconds",
    body: "Catches truncated arrays, trailing commas, bare keys, single quotes and fenced output before your script crashes — no paid retry round-trip. Try it: edit the broken payload and watch it heal.",
    specs: [
      ["Latency", "Sub-millisecond for typical payloads"],
      ["Retry cost", "$0.00"],
      ["Fixes", "Commas, quotes, keys, fences, truncation"],
      ["Usage", "sublessai heal out.txt · stdin pipe"],
    ],
  },
];

/* ───────────── 01 · breaker schematic ───────────── */
function BreakerSchematic() {
  const [calls, setCalls] = useState<number[]>([]);
  const n = calls.length;
  const fire = () => setCalls((c) => (c.length >= 3 ? [] : [...c, Date.now()]));
  const tripped = n >= 3;
  return (
    <div className="flex flex-col gap-5">
      <div className="relative grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-0">
        <Node label="Agent" sub="claude / codex" />
        <Track>
          {calls.map((id, i) => (
            <motion.span
              key={id}
              initial={{ left: "0%", opacity: 1 }}
              animate={{ left: "100%", opacity: [1, 1, 0] }}
              transition={{ duration: 0.5, ease: "linear" }}
              className={`absolute top-1/2 size-2 -translate-y-1/2 ${i === 2 ? "bg-breaker" : "bg-ink"}`}
            />
          ))}
        </Track>
        <Node label="sublessai" sub="PreToolUse" tone={tripped ? "red" : n > 0 ? "amber" : "ink"} />
        <Track dim={tripped}>
          {calls.slice(0, 2).map((id) => (
            <motion.span
              key={id}
              initial={{ left: "0%", opacity: 0 }}
              animate={{ left: "100%", opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.5, delay: 0.45, ease: "linear" }}
              className="absolute top-1/2 size-2 -translate-y-1/2 bg-ink"
            />
          ))}
          {tripped ? (
            <span className="label-mono absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-obsidian px-1.5 text-breaker">exit 2</span>
          ) : null}
        </Track>
        <Node label="Tool" sub="Bash(npm test)" dim={tripped} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 w-8 border transition-colors ${
                i < n ? (i === 2 ? "border-breaker bg-breaker" : "border-signal bg-signal") : "border-hairline-strong"
              }`}
            />
          ))}
        </div>
        <span className="label-mono text-ink-mute" aria-live="polite">
          {tripped ? "Tripped · call 3 blocked" : `Same failure signature · ${n}/3`}
        </span>
        <KeyButton onClick={fire}>{tripped ? "Reset breaker" : "Fire identical tool call"}</KeyButton>
      </div>
    </div>
  );
}

function Node({ label, sub, tone = "ink", dim }: { label: string; sub: string; tone?: "ink" | "amber" | "red"; dim?: boolean }) {
  const border = tone === "red" ? "border-breaker" : tone === "amber" ? "border-signal" : "border-hairline-strong";
  return (
    <div className={`flex flex-col items-start border ${border} bg-graphite px-2.5 py-2 transition-[border-color,opacity] sm:px-3 ${dim ? "opacity-40" : ""}`}>
      <span className={`font-mono text-[12px] sm:text-[13px] ${tone === "red" ? "text-breaker" : "text-ink"}`}>{label}</span>
      <span className="label-mono hidden text-ink-mute sm:block">{sub}</span>
    </div>
  );
}
function Track({ children, dim }: { children?: ReactNode; dim?: boolean }) {
  return (
    <div className="relative mx-1 h-6">
      <span className={`absolute top-1/2 right-0 left-0 h-px ${dim ? "bg-hairline" : "bg-hairline-strong"}`} />
      {children}
    </div>
  );
}

/* ───────────── 02 · predictor digest ───────────── */
function PredictorDigest() {
  const owned = useMemo(() => new Set<Asset>(["claudePro", "chatgptPlus"]), []);
  const rows = useMemo(
    () => PRESETS.map((p) => ({ label: p.label, r: predict({ text: p.text, preset: p.id, scope: "medium", assets: owned }) })),
    [owned],
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="label-mono text-ink-mute">Live digest · medium scope · Claude Pro + ChatGPT Plus</div>
      <div className="border border-hairline">
        {rows.map(({ label, r }, i) => (
          <div key={label} className={`grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-3 py-2.5 sm:grid-cols-[1.3fr_1fr_auto] ${i ? "border-t border-hairline" : ""}`}>
            <span className="text-sm text-ink-dim">{label}</span>
            <span className="order-3 font-mono text-[13px] text-ink sm:order-none">{r.model.name}</span>
            <span className={`font-mono text-[13px] tnum ${r.window && r.window.high > 85 ? "text-breaker" : r.window && r.window.high > 60 ? "text-signal" : "text-ink"}`}>
              {r.window ? `${fmtPct(r.window.low)}–${fmtPct(r.window.high)}%` : "—"}
            </span>
          </div>
        ))}
      </div>
      <a
        href="#predictor"
        className="inline-flex min-h-11 w-fit items-center gap-2 border border-hairline-strong px-4 font-mono text-[13px] text-ink transition-colors hover:border-ink"
      >
        Open the full predictor <ArrowDown aria-hidden="true" className="size-4 rotate-180" />
      </a>
    </div>
  );
}

/* ───────────── 03 · cache schematic ───────────── */
type Block = { id: string; label: string; k: number; dyn: boolean };
const BLOCKS: Block[] = [
  { id: "ts", label: "Current time: 2026-12-17T13:52:08Z", k: 0.1, dyn: true },
  { id: "sys", label: "System prompt", k: 4.2, dyn: false },
  { id: "tools", label: "Tool schemas (14)", k: 6.8, dyn: false },
  { id: "repo", label: "Repo map", k: 12.4, dyn: false },
  { id: "turn", label: "User turn + diff", k: 1.6, dyn: true },
];
function CacheSchematic() {
  const [opt, setOpt] = useState(false);
  const order = opt ? [...BLOCKS.filter((b) => !b.dyn), ...BLOCKS.filter((b) => b.dyn)] : BLOCKS;
  const total = BLOCKS.reduce((a, b) => a + b.k, 0);
  let cacheable = 0;
  for (const b of order) {
    if (b.dyn) break;
    cacheable += b.k;
  }
  const pct = (cacheable / total) * 100;
  const saving = pct * 0.9; // cached reads ≈ 90% off
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-1.5">
        {order.map((b, i) => {
          const inPrefix = !b.dyn && order.slice(0, i).every((x) => !x.dyn);
          return (
            <motion.li
              layout
              key={b.id}
              transition={{ type: "spring", stiffness: 500, damping: 40 }}
              className={`flex items-center justify-between gap-3 border px-3 py-2 font-mono text-[12px] ${
                b.dyn ? "border-dashed border-signal text-signal" : inPrefix ? "border-ink bg-anodized text-ink" : "border-hairline-strong text-ink-dim"
              }`}
            >
              <span className="truncate">{b.label}</span>
              <span className="label-mono shrink-0 tnum">
                {b.dyn ? "dynamic" : inPrefix ? "cached" : "miss"} · {b.k}k
              </span>
            </motion.li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[13px] text-ink-dim tnum">
          Cacheable prefix <span className="text-ink">{cacheable.toFixed(1)}k</span> / {total.toFixed(1)}k ·{" "}
          <span className={opt ? "text-signal" : "text-ink-mute"}>−{Math.round(saving)}% input cost</span>
        </span>
        <KeyButton onClick={() => setOpt((o) => !o)} pressed={opt}>
          {opt ? "Revert order" : "Optimize block order"}
        </KeyButton>
      </div>
    </div>
  );
}

/* ───────────── 04 · JSON healer ───────────── */
const BROKEN = `Here is the JSON:
{ status: 'ok', "items": [
  {"id": 1, "name": "alpha", "tags": ['a','b'],},
  {"id": 2, "name": "beta", "done": True`;

function JsonHealer() {
  const [src, setSrc] = useState(BROKEN);
  const res = useMemo(() => healJson(src), [src]);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <label className="flex flex-col gap-1.5">
        <span className="label-mono text-ink-mute">Model output (broken)</span>
        <textarea
          value={src}
          onChange={(e) => setSrc(e.target.value)}
          spellCheck={false}
          rows={8}
          data-lenis-prevent
          className="min-h-[188px] resize-none border border-hairline-strong bg-graphite p-3 font-mono text-[12px] leading-5 text-ink-dim focus:border-ink focus:outline-none"
        />
      </label>
      <div className="flex flex-col gap-1.5">
        <span className={`label-mono ${res.ok ? "text-ink-mute" : "text-breaker"}`}>
          {res.ok ? `Healed · ${res.repairs.length} repairs · ${res.ms.toFixed(2)} ms · $0.00 retry` : "Unrecoverable · would retry"}
        </span>
        <pre data-lenis-prevent className="min-h-[188px] overflow-auto border border-hairline bg-obsidian p-3 font-mono text-[12px] leading-5 text-ink">
          {res.output}
        </pre>
      </div>
      <ul className="flex flex-wrap gap-1.5 md:col-span-2" aria-label="Repairs applied">
        {res.repairs.map((r) => (
          <li key={r} className="label-mono border border-hairline-strong px-2 py-1 text-ink-dim normal-case tracking-normal">
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

function KeyButton({ children, onClick, pressed }: { children: ReactNode; onClick: () => void; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className="inline-flex min-h-11 items-center gap-2 border border-ink bg-ink px-4 font-mono text-[13px] text-obsidian transition-[background-color,color,transform] duration-100 hover:bg-transparent hover:text-ink active:scale-[0.98]"
    >
      {children}
      <ArrowRight aria-hidden="true" weight="bold" className="size-3.5" />
    </button>
  );
}

const SCHEMATIC: Record<ModId, () => ReactElement> = {
  breaker: BreakerSchematic,
  predictor: PredictorDigest,
  cache: CacheSchematic,
  json: JsonHealer,
};

export function ModuleRack() {
  const [active, setActive] = useState<ModId>("breaker");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const mod = MODULES.find((m) => m.id === active)!;
  const Schematic = SCHEMATIC[active];

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = i;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") n = (i + 1) % MODULES.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = (i - 1 + MODULES.length) % MODULES.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = MODULES.length - 1;
    else return;
    e.preventDefault();
    setActive(MODULES[n].id);
    refs.current[n]?.focus();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12">
      <div className="border-b border-hairline lg:col-span-5 lg:border-r lg:border-b-0">
      <div role="tablist" aria-orientation="vertical" aria-label="Core modules" className="flex flex-col lg:sticky lg:top-14">
        {MODULES.map((m, i) => {
          const on = m.id === active;
          return (
            <button
              key={m.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              id={`tab-${m.id}`}
              aria-selected={on}
              aria-controls={`panel-${m.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(m.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`group relative flex items-start gap-4 px-4 py-5 text-left transition-colors duration-150 sm:px-6 lg:px-8 lg:py-7 ${
                i ? "border-t border-hairline" : ""
              } ${on ? "bg-carbon" : "hover:bg-carbon/60"}`}
            >
              {on ? (
                <motion.span layoutId="rack-indicator" transition={{ type: "spring", stiffness: 700, damping: 40 }} className="absolute inset-y-0 left-0 w-[2px] bg-ink" aria-hidden="true" />
              ) : null}
              <span className={`font-mono text-[13px] tnum ${on ? "text-ink" : "text-ink-mute"}`}>{m.n}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className={`font-display text-xl font-medium tracking-[-0.02em] sm:text-2xl ${on ? "text-ink" : "text-ink-dim group-hover:text-ink"}`}>{m.name}</span>
                <span className="text-sm text-ink-mute">{m.line}</span>
              </span>
              <span
                aria-hidden="true"
                className={`mt-2 size-2 shrink-0 border transition-colors ${on ? "border-ink bg-ink" : "border-hairline-strong"}`}
              />
            </button>
          );
        })}
      </div>
      </div>

      <div className="relative lg:col-span-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            role="tabpanel"
            id={`panel-${active}`}
            aria-labelledby={`tab-${active}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            className="flex h-full flex-col"
          >
            <div className="border-b border-hairline p-4 sm:p-6 lg:p-8">
              <div className="label-mono mb-5 flex items-center justify-between text-ink-mute">
                <span>Schematic · Module {mod.n}</span>
                <span>Interactive</span>
              </div>
              <Schematic />
            </div>
            <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1.2fr_1fr] lg:p-8">
              <p className="max-w-[58ch] text-[15px] leading-relaxed text-ink-dim">{mod.body}</p>
              <dl className="grid grid-cols-1 border-t border-hairline">
                {mod.specs.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-hairline py-2">
                    <dt className="label-mono shrink-0 text-ink-mute">{k}</dt>
                    <dd className="text-right font-mono text-[12px] text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
