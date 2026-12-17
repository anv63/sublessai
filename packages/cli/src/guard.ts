/* ────────────────────────────────────────────────────────────────
   Native Agent Circuit Breaker.

   Invoked by Claude Code / Codex CLI as a command hook. Reads the hook
   payload (JSON) from stdin, keeps a tiny per-session ledger on disk,
   and exits 2 with a corrective stderr message when the agent is
   stuck in a loop. Any internal error FAILS OPEN (exit 0) so the guard
   can never break your agent.
   ──────────────────────────────────────────────────────────────── */

import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { paths } from "./paths.js";

export type GuardConfig = {
  /** identical call that already failed this many times is blocked */
  failLimit: number;
  /** identical call made this many times in the window is blocked, even without failures */
  repeatLimit: number;
  /** number of recent events considered */
  window: number;
};

export const DEFAULT_CONFIG: GuardConfig = { failLimit: 3, repeatLimit: 8, window: 30 };

export type LedgerEvent = { sig: string; tool: string; kind: "call" | "ok" | "fail" | "block"; ts: number };
export type Ledger = { events: LedgerEvent[] };

export type HookPayload = {
  session_id?: string;
  sessionId?: string;
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: unknown;
  tool_response?: unknown;
  error?: unknown;
  cwd?: string;
};

export type Decision = { block: false } | { block: true; reason: string };

/* ───────── fingerprinting ───────── */

function stable(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
    .join(",")}}`;
}

export function signature(tool: string, input: unknown): string {
  return createHash("sha1").update(`${tool}\u0000${stable(input)}`).digest("hex").slice(0, 8);
}

/** Best-effort failure detection across Claude Code / Codex tool responses. */
export function isFailure(p: HookPayload): boolean {
  if (p.hook_event_name === "PostToolUseFailure") return true;
  if (p.error) return true;
  const r = p.tool_response as Record<string, unknown> | string | undefined | null;
  if (!r) return false;
  if (typeof r === "string") return /^(error|Error:|fatal:)/.test(r.trim());
  if (r.is_error === true || r.isError === true || r.success === false || r.interrupted === true) return true;
  for (const k of ["exit_code", "exitCode", "returncode", "code"]) {
    const v = r[k];
    if (typeof v === "number" && v !== 0) return true;
  }
  return false;
}

/* ───────── pure decision logic (unit-tested) ───────── */

export function decide(ledger: Ledger, sig: string, tool: string, cfg: GuardConfig): Decision {
  const recent = ledger.events.slice(-cfg.window);
  const same = recent.filter((e) => e.sig === sig);
  const fails = same.filter((e) => e.kind === "fail").length;
  const calls = same.filter((e) => e.kind === "call").length;

  if (fails >= cfg.failLimit) {
    return {
      block: true,
      reason:
        `[sublessai] Circuit breaker tripped: this exact ${tool} call has already failed ${fails}× in this session (sig ${sig}). ` +
        `Repeating it will fail again and burn quota. Stop and change approach: re-read the relevant files, inspect the actual error, ` +
        `or ask the user for guidance before retrying.`,
    };
  }
  if (calls >= cfg.repeatLimit) {
    return {
      block: true,
      reason:
        `[sublessai] Circuit breaker tripped: identical ${tool} call repeated ${calls}× within the last ${cfg.window} tool calls (sig ${sig}) ` +
        `with no change in input. You appear to be looping. Summarize what you have learned and take a different action.`,
    };
  }
  return { block: false };
}

/* ───────── ledger IO ───────── */

const safeId = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "default";

function ledgerPath(session: string) {
  return join(paths.state(), `${safeId(session)}.json`);
}

export function readLedger(session: string): Ledger {
  try {
    const l = JSON.parse(readFileSync(ledgerPath(session), "utf8")) as Ledger;
    return Array.isArray(l.events) ? l : { events: [] };
  } catch {
    return { events: [] };
  }
}

export function writeLedger(session: string, ledger: Ledger, keep = 200) {
  mkdirSync(paths.state(), { recursive: true });
  const p = ledgerPath(session);
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify({ events: ledger.events.slice(-keep) }));
  renameSync(tmp, p); // atomic on the same filesystem
}

export function readConfig(): GuardConfig {
  try {
    return { ...DEFAULT_CONFIG, ...(JSON.parse(readFileSync(paths.config(), "utf8")) as Partial<GuardConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function logEvent(entry: Record<string, unknown>) {
  try {
    mkdirSync(paths.home(), { recursive: true });
    appendFileSync(paths.log(), JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n");
  } catch {
    /* logging must never break the hook */
  }
}

/* ───────── hook entry point ───────── */

export type GuardResult = { exitCode: 0 | 2; stderr: string };

export function runGuard(phase: string, raw: string, client = "unknown"): GuardResult {
  if (process.env.SUBLESSAI_DISABLE === "1") return { exitCode: 0, stderr: "" };
  let p: HookPayload;
  try {
    p = JSON.parse(raw) as HookPayload;
  } catch {
    return { exitCode: 0, stderr: "" };
  }
  const tool = p.tool_name ?? "unknown";
  const session = p.session_id ?? p.sessionId ?? "default";
  const sig = signature(tool, p.tool_input ?? null);
  const ledger = readLedger(session);
  const cfg = readConfig();
  const now = Date.now();

  if (phase === "pre") {
    const d = decide(ledger, sig, tool, cfg);
    if (d.block) {
      ledger.events.push({ sig, tool, kind: "block", ts: now });
      writeLedger(session, ledger);
      logEvent({ type: "block", client, session, tool, sig, cwd: p.cwd });
      return { exitCode: 2, stderr: d.reason };
    }
    ledger.events.push({ sig, tool, kind: "call", ts: now });
    writeLedger(session, ledger);
    return { exitCode: 0, stderr: "" };
  }

  // post / fail
  const failed = phase === "fail" || isFailure(p);
  ledger.events.push({ sig, tool, kind: failed ? "fail" : "ok", ts: now });
  writeLedger(session, ledger);
  return { exitCode: 0, stderr: "" };
}
