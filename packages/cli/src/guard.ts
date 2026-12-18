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
import { isPro } from "./license.js";
import { recordUsage } from "./ledger.js";

export type GuardConfig = {
  /** identical call that already failed this many times is blocked */
  failLimit: number;
  /** identical call made this many times in the window is blocked, even without failures */
  repeatLimit: number;
  /** same call producing the identical output this many times is blocked (client-agnostic loop signal) */
  sameOutcomeLimit: number;
  /** Pro: near-duplicate failing calls on the same target file/command before semantic trip */
  semanticFailLimit: number;
  /** Pro: response byte threshold considered a context-bloat dump */
  bloatBytes: number;
  /** number of recent events considered */
  window: number;
  /** capture the last raw hook payload per client/phase to ~/.sublessai/debug/ */
  debug: boolean;
};

export const DEFAULT_CONFIG: GuardConfig = {
  failLimit: 3,
  repeatLimit: 8,
  sameOutcomeLimit: 4,
  semanticFailLimit: 4,
  bloatBytes: 120_000,
  window: 30,
  debug: false,
};

export type LedgerEvent = {
  sig: string;
  sem?: string;
  tool: string;
  kind: "call" | "ok" | "fail" | "block";
  ts: number;
  out?: string;
  bytes?: number;
};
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

/** Near-duplicate fingerprint (Pro): normalizes patch bodies, line numbers, quotes, and volatile flags. */
export function semanticSignature(tool: string, input: unknown): string {
  let basis = tool.toLowerCase();
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const o = input as Record<string, unknown>;
    const fileTarget = o.file_path ?? o.path ?? o.filePath ?? o.target_file;
    if (typeof fileTarget === "string") {
      basis += `\u0000file:${fileTarget.trim()}`;
    } else if (typeof o.command === "string") {
      const normCmd = o.command
        .replace(/["']/g, "")
        .replace(/\/tmp\/[^\s]+/g, "/tmp/_")
        .replace(/\b\d+\b/g, "#")
        .replace(/\s+/g, " ")
        .trim();
      basis += `\u0000cmd:${normCmd}`;
    } else {
      basis += `\u0000${stable(input).replace(/\b\d+\b/g, "#")}`;
    }
  } else {
    basis += `\u0000${String(input ?? "")}`;
  }
  return createHash("sha1").update(basis).digest("hex").slice(0, 8);
}

/* Text signals of a failed command. Codex sends tool_response as plain text
   with no exit code, so structured fields alone are not enough. */
const FAIL_TEXT: RegExp[] = [
  /\bexit(?:ed)?(?:\s+with)?\s+(?:code|status)[:\s]+(?!0\b)\d+/i,
  /\bexit code:\s*(?!0\b)\d+/i,
  /no such file or directory/i,
  /command not found/i,
  /operation not permitted/i,
  /permission denied/i,
  /^\s*(?:error|fatal|panic)[:\[ ]/im,
  /\bnpm ERR!|\bnpm error\b/,
  /Traceback \(most recent call last\)/,
  /\b\d+\s+(?:failing|failed)\b/i,
  /\bFAIL(?:ED)?\b/,
  /\b(?:TypeError|ReferenceError|SyntaxError|ModuleNotFoundError|AssertionError)\b/,
];

function responseText(r: unknown): string {
  if (r == null) return "";
  if (typeof r === "string") return r;
  if (typeof r !== "object") return String(r);
  const o = r as Record<string, unknown>;
  const parts: string[] = [];
  for (const k of ["stderr", "output", "stdout", "content", "text", "result", "message", "error"]) {
    const v = o[k];
    if (typeof v === "string") parts.push(v);
    else if (Array.isArray(v))
      for (const x of v)
        if (x && typeof x === "object" && typeof (x as { text?: unknown }).text === "string")
          parts.push((x as { text: string }).text);
  }
  return parts.join("\n");
}

/** Best-effort failure detection across Claude Code / Codex tool responses. */
export function isFailure(p: HookPayload): boolean {
  if (p.hook_event_name === "PostToolUseFailure") return true;
  if (p.error) return true;
  const r = p.tool_response;
  if (r && typeof r === "object") {
    const o = r as Record<string, unknown>;
    if (o.is_error === true || o.isError === true || o.success === false || o.interrupted === true) return true;
    for (const k of ["exit_code", "exitCode", "returncode", "code"]) {
      const v = o[k];
      if (typeof v === "number") return v !== 0; // structured exit code is authoritative
    }
  }
  const text = responseText(r).slice(0, 20_000);
  return text.length > 0 && FAIL_TEXT.some((re) => re.test(text));
}

/** Stable hash of a tool's output, used to spot "same call, same result" loops. */
export function outcomeHash(r: unknown): string {
  const t = typeof r === "string" ? r : stable(r ?? null);
  return createHash("sha1").update(t.replace(/\d{2}:\d{2}:\d{2}(\.\d+)?/g, "")).digest("hex").slice(0, 8);
}

/* ───────── pure decision logic (unit-tested) ───────── */

export function decide(
  ledger: Ledger,
  sig: string,
  tool: string,
  cfg: GuardConfig,
  opts: { pro?: boolean; sem?: string } = {},
): Decision {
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
  const outs = new Map<string, number>();
  for (const e of same) if (e.out && (e.kind === "ok" || e.kind === "fail")) outs.set(e.out, (outs.get(e.out) ?? 0) + 1);
  const maxSame = Math.max(0, ...outs.values());
  if (maxSame >= cfg.sameOutcomeLimit) {
    return {
      block: true,
      reason:
        `[sublessai] Circuit breaker tripped: this exact ${tool} call has returned the identical result ${maxSame}× (sig ${sig}). ` +
        `Running it again will not change anything and burns quota. Use the output you already have, or change the command/approach.`,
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

  if (opts.pro && opts.sem) {
    const semMatches = recent.filter((e) => e.sem === opts.sem);
    const semFails = semMatches.filter((e) => e.kind === "fail").length;
    if (semFails >= cfg.semanticFailLimit) {
      return {
        block: true,
        reason:
          `[sublessai pro] Semantic loop breaker tripped: ${semFails} near-identical ${tool} calls on the same target have failed ` +
          `(sem ${opts.sem}). Tweaking minor arguments is thrashing your 5-hour quota. Step back, inspect dependencies or types, ` +
          `and formulate a fundamentally different fix.`,
      };
    }
    const bloatHits = semMatches.filter((e) => (e.bytes ?? 0) >= cfg.bloatBytes).length;
    if (bloatHits >= 2) {
      return {
        block: true,
        reason:
          `[sublessai pro] Context-bloat guard tripped: ${tool} on this target already dumped >${Math.round(cfg.bloatBytes / 1024)}KB ` +
          `${bloatHits}× in this session. Narrow the output with grep, head/tail, or specific line ranges before running again.`,
      };
    }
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

function captureDebug(client: string, phase: string, raw: string) {
  try {
    const dir = join(paths.home(), "debug");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${client.replace(/[^a-z]/gi, "")}-${phase.replace(/[^a-z]/gi, "")}.json`), raw.slice(0, 16_000));
  } catch {
    /* never break the hook */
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
  const sem = semanticSignature(tool, p.tool_input ?? null);
  const pro = isPro();
  const ledger = readLedger(session);
  const cfg = readConfig();
  const now = Date.now();
  if (cfg.debug) captureDebug(client, phase, raw);

  if (phase === "pre") {
    const d = decide(ledger, sig, tool, cfg, { pro, sem });
    if (d.block) {
      ledger.events.push({ sig, sem, tool, kind: "block", ts: now });
      writeLedger(session, ledger);
      logEvent({ type: "block", client, session, tool, sig, sem, pro, cwd: p.cwd });
      return { exitCode: 2, stderr: d.reason };
    }
    ledger.events.push({ sig, sem, tool, kind: "call", ts: now });
    writeLedger(session, ledger);
    return { exitCode: 0, stderr: "" };
  }

  // post / fail
  const failed = phase === "fail" || isFailure(p);
  const inStr = stable(p.tool_input ?? "");
  const outStr = responseText(p.tool_response ?? p.error ?? "");
  const outBytes = Buffer.byteLength(outStr, "utf8");
  ledger.events.push({
    sig,
    sem,
    tool,
    kind: failed ? "fail" : "ok",
    ts: now,
    out: outcomeHash(p.tool_response ?? p.error ?? null),
    bytes: outBytes,
  });
  writeLedger(session, ledger);
  recordUsage({
    ts: now,
    client,
    session,
    tool,
    inTok: Math.max(1, Math.round(Buffer.byteLength(inStr, "utf8") / 4)),
    outTok: Math.max(1, Math.round(outBytes / 4)),
  });
  return { exitCode: 0, stderr: "" };
}
