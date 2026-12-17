import { readFileSync } from "node:fs";
import { mkdirSync, writeFileSync } from "node:fs";
import { runGuard, readConfig, DEFAULT_CONFIG, type GuardConfig } from "./guard.js";
import { detectClients, installHooks, installRuntime, isInstalled, removeHooks, type Client, type ChangeResult } from "./install.js";
import { predict, fmtPct, fmtTokens, fmtUsd, type Asset, type Scope } from "./predict.js";
import { healJson } from "./heal.js";
import { paths } from "./paths.js";

const VERSION = "0.1.1";

/* ───────── tiny arg parser ───────── */
function parse(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=", 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith("-") && ["scope", "plans", "client", "fail-limit", "repeat-limit", "same-outcome-limit", "window", "debug"].includes(k))
        flags[k] = argv[++i];
      else flags[k] = true;
    } else if (a === "-h") flags.help = true;
    else if (a === "-v") flags.version = true;
    else pos.push(a);
  }
  return { pos, flags };
}

/* ───────── output helpers ───────── */
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code: string) => (s: string) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const dim = c("2");
const bold = c("1");
const amber = c("33");
const red = c("31");
const green = c("32");

function printDiff(r: ChangeResult) {
  const a = r.before.split("\n");
  const b = r.after.split("\n");
  const aSet = new Set(a.map((l) => l.trim()));
  const bSet = new Set(b.map((l) => l.trim()));
  for (const l of a) if (l.trim() && !bSet.has(l.trim())) console.log(red(`  - ${l}`));
  for (const l of b) if (l.trim() && !aSet.has(l.trim())) console.log(green(`  + ${l}`));
}

const HELP = `${bold("sublessai")} ${dim(`v${VERSION}`)} — local-first AI quota guard

${bold("Usage")}
  sublessai init [--claude] [--codex] [--proxy] [--project] [--dry-run]
      Register the circuit-breaker hooks (auto-detects installed clients).
  sublessai remove [--claude] [--codex] [--project]
      Unregister the hooks. Your other settings are left untouched.
  sublessai status
      Show where the guard is installed and recent blocks.
  sublessai predict "<task>" [--scope small|medium|large] [--plans claude-pro,chatgpt-plus,...]
      Pre-flight model recommendation and quota burn forecast.
      plans: claude-pro, claude-max, chatgpt-plus, api, local
  sublessai heal [file.json]
      Repair malformed JSON from a file or stdin; prints valid JSON to stdout.
  sublessai config [--fail-limit N] [--repeat-limit N] [--same-outcome-limit N] [--window N] [--debug on|off]
      Tune the breaker. No flags prints the current config.
  sublessai guard <pre|post|fail> --client <claude|codex>
      Hook entry point (called by Claude Code / Codex, reads JSON on stdin).

${bold("Environment")}
  SUBLESSAI_DISABLE=1   bypass the guard for one session
  SUBLESSAI_HOME        state directory (default ~/.sublessai)
`;

function readStdin(): string {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

/* ───────── commands ───────── */

function cmdInit(flags: Record<string, string | true>) {
  const project = !!flags.project;
  const dryRun = !!flags["dry-run"];
  let clients: Client[] = [];
  if (flags.claude) clients.push("claude");
  if (flags.codex) clients.push("codex");
  if (flags.proxy) {
    console.log(amber("! The local proxy for raw API scripts ships in v0.2 — skipping --proxy for now."));
  }
  if (!clients.length && !flags.proxy) {
    clients = detectClients();
    if (!clients.length) {
      console.log("No Claude Code (~/.claude) or Codex CLI (~/.codex) install found.");
      console.log(`Run with ${bold("--claude")} or ${bold("--codex")} to install anyway.`);
      process.exitCode = 1;
      return;
    }
    console.log(dim(`Detected: ${clients.join(", ")}`));
  }
  if (!clients.length) return;

  const cli = dryRun ? `${paths.bin()}/cli.js` : installRuntime();
  if (!dryRun) console.log(`${green("✓")} Runtime installed → ${dim(cli)}`);

  for (const client of clients) {
    try {
      const r = installHooks(client, cli, { project, dryRun });
      console.log(`\n${green("✓")} ${bold(client === "claude" ? "Claude Code" : "Codex CLI")} → ${r.path}${dryRun ? dim(" (dry run)") : ""}`);
      if (r.backup) console.log(dim(`  backup: ${r.backup}`));
      if (r.changed) printDiff(r);
      else console.log(dim("  already up to date"));
      if (client === "codex") {
        console.log(amber("  ! Codex skips new hooks until you trust them: start codex and run /hooks to review & trust."));
      }
    } catch (e) {
      console.error(red(`✗ ${client}: ${(e as Error).message}`));
      process.exitCode = 1;
    }
  }
  const cfg = readConfig();
  console.log(
    `\n${bold("Guard armed.")} Blocks a tool call after ${cfg.failLimit} identical failures, ${cfg.sameOutcomeLimit} identical results, or ${cfg.repeatLimit} identical repeats.` +
      `\n${dim("0 API keys · 0 network calls · state in " + paths.home())}` +
      `\n${dim("Undo anytime: npx sublessai remove")}`,
  );
}

function cmdRemove(flags: Record<string, string | true>) {
  const project = !!flags.project;
  const clients: Client[] = flags.claude || flags.codex ? [] : ["claude", "codex"];
  if (flags.claude) clients.push("claude");
  if (flags.codex) clients.push("codex");
  for (const client of clients) {
    try {
      const r = removeHooks(client, { project });
      console.log(`${r.changed ? green("✓ removed") : dim("· nothing to remove")} ${client} ${dim(r.path)}`);
    } catch (e) {
      console.error(red(`✗ ${client}: ${(e as Error).message}`));
      process.exitCode = 1;
    }
  }
}

function cmdStatus() {
  console.log(bold(`sublessai v${VERSION}`));
  for (const client of ["claude", "codex"] as Client[]) {
    const g = isInstalled(client, false);
    const p = isInstalled(client, true);
    console.log(`  ${client.padEnd(7)} ${g ? green("armed (user)") : dim("not installed")}${p ? green(" · armed (project)") : ""}`);
  }
  const cfg = readConfig();
  console.log(dim(`  config  failLimit=${cfg.failLimit} sameOutcomeLimit=${cfg.sameOutcomeLimit} repeatLimit=${cfg.repeatLimit} window=${cfg.window} debug=${cfg.debug}`));
  try {
    const lines = readFileSync(paths.log(), "utf8").trim().split("\n").filter(Boolean);
    const blocks = lines.map((l) => JSON.parse(l) as { type: string; ts: string; tool: string; client: string }).filter((e) => e.type === "block");
    console.log(`  blocks  ${blocks.length} total`);
    for (const b of blocks.slice(-5)) console.log(dim(`          ${b.ts}  ${b.client}  ${b.tool}`));
  } catch {
    console.log(dim("  blocks  none yet"));
  }
}

const PLAN_MAP: Record<string, Asset> = {
  "claude-pro": "claudePro",
  "claude-max": "claudeMax",
  "chatgpt-plus": "chatgptPlus",
  api: "api",
  local: "openWeight",
  "open-weight": "openWeight",
};

function bar(lo: number, hi: number, width = 40) {
  let s = "";
  for (let i = 0; i < width; i++) {
    const pos = ((i + 1) / width) * 100;
    s += pos <= lo ? "█" : pos - 100 / width < hi ? "▒" : "·";
  }
  const col = hi > 85 ? red : hi > 60 ? amber : (x: string) => x;
  return col(s);
}

function cmdPredict(pos: string[], flags: Record<string, string | true>) {
  const text = pos.join(" ").trim();
  if (!text) {
    console.error('Usage: sublessai predict "<task description>" [--scope medium] [--plans claude-pro,chatgpt-plus]');
    process.exitCode = 1;
    return;
  }
  const sc = String(flags.scope ?? "medium").toLowerCase();
  const scope: Scope = sc.startsWith("s") ? "small" : sc.startsWith("l") ? "large" : "medium";
  const plans = String(flags.plans ?? "claude-pro").split(",").map((s) => s.trim().toLowerCase());
  const assets = new Set<Asset>();
  for (const p of plans) {
    const a = PLAN_MAP[p];
    if (!a) {
      console.error(red(`Unknown plan "${p}". Use: ${Object.keys(PLAN_MAP).join(", ")}`));
      process.exitCode = 1;
      return;
    }
    assets.add(a);
  }
  const r = predict({ text, preset: null, scope, assets });
  console.log(`${dim("task")}      ${r.category} · ${scope}`);
  console.log(`${dim("#1 model")}  ${bold(r.model.name)}`);
  console.log(`          ${dim(r.reasoning)}`);
  console.log(`${dim("fallback")}  ${r.fallback ? r.fallback.name + dim(" — " + r.fallbackNote) : dim(r.fallbackNote)}`);
  if (r.window && r.week) {
    console.log(`${dim("5H window")} ${bar(r.window.low, r.window.high)} ${fmtPct(r.window.low)}–${fmtPct(r.window.high)}% ${dim(r.window.plan)}`);
    console.log(`${dim("weekly")}    ${bar(r.week.low, r.week.high)} ${fmtPct(r.week.low)}–${fmtPct(r.week.high)}%`);
    if (r.window.high > 100) console.log(red(`          ! exceeds one 5-hour window — split into ${r.sessions} sessions`));
  } else {
    console.log(`${dim("quota")}     ${r.localOnly ? "local compute — no cap" : "metered API — no window cap"}`);
  }
  console.log(`${dim("API eq.")}   ${fmtUsd(r.apiCost.low)}–${fmtUsd(r.apiCost.high)} ${dim("@ " + r.apiCost.model)}`);
  console.log(`${dim("tokens")}    ~${fmtTokens(r.tokens.total)} ${dim(`(${fmtTokens(r.tokens.input)} in · ${fmtTokens(r.tokens.output)} out)`)}`);
  console.log(`${dim("loop risk")} ${amber(`+${r.loopRisk.pct}%`)} if unguarded`);
  console.log(dim("Estimates use indicative plan calibrations; providers don't publish exact budgets."));
}

function cmdHeal(pos: string[]) {
  let src = "";
  if (pos[0]) src = readFileSync(pos[0], "utf8");
  else if (process.stdin.isTTY) {
    console.error("Usage: sublessai heal file.json   or   cat out.txt | sublessai heal");
    process.exitCode = 1;
    return;
  } else src = readStdin();
  const r = healJson(src);
  process.stdout.write(r.output + "\n");
  process.stderr.write(
    r.ok ? dim(`healed · ${r.repairs.length} repairs (${r.repairs.join(", ") || "none"}) · ${r.ms.toFixed(2)}ms\n`) : red("unrecoverable JSON\n"),
  );
  if (!r.ok) process.exitCode = 1;
}

function cmdConfig(flags: Record<string, string | true>) {
  const cfg: GuardConfig = { ...readConfig() };
  const map: [string, "failLimit" | "repeatLimit" | "sameOutcomeLimit" | "window"][] = [
    ["fail-limit", "failLimit"],
    ["repeat-limit", "repeatLimit"],
    ["same-outcome-limit", "sameOutcomeLimit"],
    ["window", "window"],
  ];
  let changed = false;
  if (flags.debug !== undefined) {
    cfg.debug = flags.debug === true || flags.debug === "on" || flags.debug === "true";
    changed = true;
    if (cfg.debug) console.log(amber(`debug on: last raw hook payloads are written to ${paths.home()}/debug/ (local only)`));
  }
  for (const [flag, key] of map) {
    if (flags[flag] !== undefined) {
      const n = Number(flags[flag]);
      if (!Number.isInteger(n) || n < 1) {
        console.error(red(`--${flag} must be a positive integer`));
        process.exitCode = 1;
        return;
      }
      cfg[key] = n;
      changed = true;
    }
  }
  if (changed) {
    mkdirSync(paths.home(), { recursive: true });
    writeFileSync(paths.config(), JSON.stringify(cfg, null, 2) + "\n");
    console.log(green("✓ saved ") + dim(paths.config()));
  }
  console.log(JSON.stringify(cfg, null, 2));
  if (!changed) console.log(dim(`defaults: ${JSON.stringify(DEFAULT_CONFIG)}`));
}

/* ───────── main ───────── */

export function main(argv = process.argv.slice(2)) {
  const [cmd, ...rest] = argv;
  const { pos, flags } = parse(rest);

  if (cmd === "guard") {
    // Hot path: keep it minimal and never throw.
    try {
      const res = runGuard(pos[0] ?? "pre", readStdin(), typeof flags.client === "string" ? flags.client : "unknown");
      if (res.stderr) process.stderr.write(res.stderr + "\n");
      process.exit(res.exitCode);
    } catch {
      process.exit(0); // fail open
    }
  }

  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") return void console.log(HELP);
  if (cmd === "--version" || cmd === "-v" || cmd === "version") return void console.log(VERSION);

  switch (cmd) {
    case "init":
      return cmdInit(flags);
    case "remove":
    case "uninstall":
      return cmdRemove(flags);
    case "status":
      return cmdStatus();
    case "predict":
      return cmdPredict(pos, flags);
    case "heal":
      return cmdHeal(pos);
    case "config":
      return cmdConfig(flags);
    default:
      console.error(red(`Unknown command "${cmd}".`) + "\n");
      console.log(HELP);
      process.exitCode = 1;
  }
}

main();
