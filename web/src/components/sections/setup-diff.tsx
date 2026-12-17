"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

type Row = { t: " " | "+" | "-"; c: string };
type Tab = { id: string; file: string; label: string; note: string; before: Row[]; after: Row[] };

const r = (t: Row["t"], c: string): Row => ({ t, c });

const TABS: Tab[] = [
  {
    id: "claude",
    label: "Claude Code",
    file: "~/.claude/settings.json",
    note: "Merges three native hooks into your existing settings (a .sublessai.bak backup is written first). Before each tool call the local guard checks its ledger; exit code 2 blocks the call and stderr tells Claude why.",
    before: [r(" ", "{"), r(" ", '  "model": "sonnet"'), r(" ", "}")],
    after: [
      r(" ", "{"),
      r("-", '  "model": "sonnet"'),
      r("+", '  "model": "sonnet",'),
      r("+", '  "hooks": {'),
      r("+", '    "PreToolUse": [{ "matcher": "*", "hooks": [{ "type": "command",'),
      r("+", '      "command": "node ~/.sublessai/bin/cli.js guard pre --client claude" }] }],'),
      r("+", '    "PostToolUse": [{ "matcher": "*", "hooks": [{ "type": "command",'),
      r("+", '      "command": "node ~/.sublessai/bin/cli.js guard post --client claude" }] }],'),
      r("+", '    "PostToolUseFailure": [{ "matcher": "*", "hooks": [{ "type": "command",'),
      r("+", '      "command": "node ~/.sublessai/bin/cli.js guard fail --client claude" }] }]'),
      r("+", "  }"),
      r(" ", "}"),
    ],
  },
  {
    id: "codex",
    label: "Codex CLI",
    file: "~/.codex/hooks.json",
    note: "Same guard, same ledger, zero network calls. Codex skips new hooks until you trust them: start codex and run /hooks once to review and trust.",
    before: [r(" ", "{"), r(" ", '  "hooks": {}'), r(" ", "}")],
    after: [
      r(" ", "{"),
      r("-", '  "hooks": {}'),
      r("+", '  "hooks": {'),
      r("+", '    "PreToolUse": [{ "hooks": [{ "type": "command",'),
      r("+", '      "command": "node ~/.sublessai/bin/cli.js guard pre --client codex" }] }],'),
      r("+", '    "PostToolUse": [{ "hooks": [{ "type": "command",'),
      r("+", '      "command": "node ~/.sublessai/bin/cli.js guard post --client codex" }] }]'),
      r("+", "  }"),
      r(" ", "}"),
    ],
  },
  {
    id: "proxy",
    label: "Local Proxy · v0.2",
    file: ".env  ·  raw API scripts",
    note: "Coming in v0.2: for scripts that call the API directly, point the base URL at a local proxy that forwards untouched while predicting, cache-linting and healing JSON in-process.",
    before: [r(" ", "# your script's env"), r(" ", "ANTHROPIC_BASE_URL=https://api.anthropic.com"), r(" ", "OPENAI_BASE_URL=https://api.openai.com/v1")],
    after: [
      r(" ", "# your script's env"),
      r("-", "ANTHROPIC_BASE_URL=https://api.anthropic.com"),
      r("+", "ANTHROPIC_BASE_URL=http://localhost:7337/anthropic"),
      r("-", "OPENAI_BASE_URL=https://api.openai.com/v1"),
      r("+", "OPENAI_BASE_URL=http://localhost:7337/openai/v1"),
    ],
  },
];

function Code({ rows, side }: { rows: Row[]; side: "before" | "after" }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="label-mono flex h-9 items-center justify-between border-b border-hairline px-3 text-ink-mute">
        <span>{side === "before" ? "Before" : "After · npx sublessai init"}</span>
        <span className="tnum">{rows.length} lines</span>
      </div>
      <pre data-lenis-prevent className="overflow-x-auto py-2 font-mono text-[12px] leading-[22px]">
        {rows.map((row, i) => (
          <div
            key={i}
            className={`flex min-w-max pr-4 ${
              row.t === "+" ? "bg-ink/[0.06] text-ink" : row.t === "-" ? "text-ink-mute line-through decoration-hairline-strong" : "text-ink-dim"
            }`}
          >
            <span className="w-10 shrink-0 pr-3 text-right text-ink-mute/70 select-none tnum">{i + 1}</span>
            <span
              className={`w-5 shrink-0 select-none ${row.t === "+" ? "text-ink" : row.t === "-" ? "text-ink-mute" : "text-transparent"}`}
              aria-label={row.t === "+" ? "added" : row.t === "-" ? "removed" : undefined}
            >
              {row.t}
            </span>
            <span>{row.c}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}

export function SetupDiff() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = TABS[active];
  const added = tab.after.filter((x) => x.t === "+").length;
  const removed = tab.after.filter((x) => x.t === "-").length;

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + TABS.length) % TABS.length;
    else return;
    e.preventDefault();
    setActive(n);
    refs.current[n]?.focus();
  };

  return (
    <div className="border border-hairline-strong bg-graphite">
      <div role="tablist" aria-label="Configuration target" className="flex overflow-x-auto border-b border-hairline-strong">
        {TABS.map((t, i) => {
          const on = i === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              id={`diff-tab-${t.id}`}
              aria-selected={on}
              aria-controls="diff-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKey(e, i)}
              className={`relative flex min-h-12 flex-1 flex-col items-start justify-center px-3 text-left transition-colors sm:flex-none sm:px-5 ${
                i ? "border-l border-hairline" : ""
              } ${on ? "bg-carbon text-ink" : "text-ink-dim hover:text-ink"}`}
            >
              {on ? (
                <motion.span layoutId="diff-tab" transition={{ type: "spring", stiffness: 700, damping: 40 }} className="absolute inset-x-0 top-0 h-[2px] bg-ink" aria-hidden="true" />
              ) : null}
              <span className="font-mono text-[13px]">{t.label}</span>
              <span className="label-mono hidden text-ink-mute normal-case tracking-normal sm:block">{t.file}</span>
            </button>
          );
        })}
        <span className="label-mono ml-auto hidden items-center gap-3 px-5 text-ink-mute md:flex tnum">
          <span className="text-ink">+{added}</span>
          <span>−{removed}</span>
        </span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab.id}
          id="diff-panel"
          role="tabpanel"
          aria-labelledby={`diff-tab-${tab.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={{ duration: 0.18 }}
        >
          <div className="flex flex-col divide-y divide-hairline md:flex-row md:divide-x md:divide-y-0">
            <Code rows={tab.before} side="before" />
            <Code rows={tab.after} side="after" />
          </div>
          <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-ink-dim sm:px-5">{tab.note}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
