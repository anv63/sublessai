import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { runGuard, readConfig, DEFAULT_CONFIG, type GuardConfig } from "./guard.js";
import { detectClients, installHooks, installRuntime, isInstalled, removeHooks, type Client, type ChangeResult } from "./install.js";
import { predict, fmtPct, fmtTokens, fmtUsd, type Asset, type Scope } from "./predict.js";
import { healJson } from "./heal.js";
import { activateLicense, deactivateLicense, isPro, readLicense } from "./license.js";
import { resetLedger, summarizeLedger } from "./ledger.js";
import { analyzePromptCache } from "./cache.js";
import { startLocalProxy } from "./proxy.js";
import { paths } from "./paths.js";

const VERSION = "0.2.0";

/* ───────── tiny arg parser ───────── */
function parse(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  const valued = new Set([
    "scope",
    "plans",
    "plan",
    "client",
    "fail-limit",
    "repeat-limit",
    "same-outcome-limit",
    "semantic-fail-limit",
    "window",
    "debug",
    "port",
    "name",
  ]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=", 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith("-") && valued.has(k)) flags[k] = argv[++i];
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

${bold("Core Commands")}
  sublessai init [--claude] [--codex] [--proxy] [--project] [--dry-run]
      Register circuit-breaker hooks (auto-detects installed clients).
  sublessai remove [--claude] [--codex] [--project]
      Unregister hooks. Your other settings are left untouched.
  sublessai status
      Show active hooks, license tier, thresholds, and recent blocks.
  sublessai predict "<task>" [--scope small|medium|large] [--plans claude-pro,chatgpt-plus,...]
      Pre-flight model recommendation and quota burn forecast.
  sublessai heal [file.json]
      Repair malformed JSON from a file or stdin; prints valid JSON to stdout.
  sublessai cache [messages.json] [--rewrite]
      Lint prompt blocks for cache-busting prefixes (--rewrite requires Pro).
  sublessai proxy [--port 7337] [--heal]
      Run local 127.0.0.1 proxy (/anthropic & /openai) for raw API scripts.
  sublessai config [--fail-limit N] [--same-outcome-limit N] [--repeat-limit N] [--window N] [--debug on|off]
      Tune the breaker. No flags prints the current config.

${bold("Lifetime Pro Commands")}
  sublessai activate <LICENSE_KEY> [--name "My Laptop"]
      Activate SublessAI Lifetime Pro locally (up to 3 machines, 0 cloud calls afterward).
  sublessai deactivate
      Free this machine's activation slot.
  sublessai ledger [--plan claude-pro|claude-max] [--reset]
      Rolling 5-hour & 7-day multi-plan quota ledger and threshold alerts.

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
    console.log(
      `${green("✓")} Local proxy ready — start anytime with ${bold("npx sublessai proxy")} and set:\n` +
        `  ANTHROPIC_BASE_URL=http://127.0.0.1:7337/anthropic\n` +
        `  OPENAI_BASE_URL=http://127.0.0.1:7337/openai/v1`,
    );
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
  const pro = isPro();
  console.log(
    `\n${bold("Guard armed.")} Blocks after ${cfg.failLimit} identical failures, ${cfg.sameOutcomeLimit} identical results, or ${cfg.repeatLimit} repeats` +
      (pro ? green(` + Pro semantic/bloat guard (${cfg.semanticFailLimit} near-dup fails).`) : ".") +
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
  const lic = readLicense();
  console.log(
    bold(`sublessai v${VERSION}`) +
      " · " +
      (lic ? green(`Lifetime Pro (${lic.keyMask} · ${lic.instanceName})`) : dim("Open-Source Core (MIT)")),
  );
  for (const client of ["claude", "codex"] as Client[]) {
    const g = isInstalled(client, false);
    const p = isInstalled(client, true);
    console.log(`  ${client.padEnd(7)} ${g ? green("armed (user)") : dim("not installed")}${p ? green(" · armed (project)") : ""}`);
  }
  const cfg = readConfig();
  console.log(
    dim(
      `  config  failLimit=${cfg.failLimit} sameOutcomeLimit=${cfg.sameOutcomeLimit} repeatLimit=${cfg.repeatLimit} semanticFailLimit=${cfg.semanticFailLimit} window=${cfg.window} debug=${cfg.debug}`,
    ),
  );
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
  const map: [string, "failLimit" | "repeatLimit" | "sameOutcomeLimit" | "semanticFailLimit" | "window"][] = [
    ["fail-limit", "failLimit"],
    ["repeat-limit", "repeatLimit"],
    ["same-outcome-limit", "sameOutcomeLimit"],
    ["semantic-fail-limit", "semanticFailLimit"],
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

async function cmdActivate(pos: string[], flags: Record<string, string | true>) {
  const key = pos[0]?.trim();
  if (!key) {
    console.error("Usage: sublessai activate <LICENSE_KEY> [--name \"My Laptop\"]");
    process.exitCode = 1;
    return;
  }
  try {
    const label = typeof flags.name === "string" ? flags.name : undefined;
    const lic = await activateLicense(key, label);
    installRuntime(); // refresh ~/.sublessai/bin so active hooks get v0.2+ Pro features immediately
    console.log(`${green("✓")} ${bold("SublessAI Lifetime Pro activated")}`);
    console.log(`  key      ${lic.keyMask}`);
    console.log(`  machine  ${lic.instanceName} (${lic.activations}/${lic.activationLimit} slots used)`);
    console.log(`  stored   ${dim(paths.license())}`);
    console.log(dim("\nPro semantic loop guard, multi-plan ledger, and cache --rewrite are now active offline."));
  } catch (e) {
    console.error(red(`✗ ${(e as Error).message}`));
    process.exitCode = 1;
  }
}

async function cmdDeactivate() {
  const res = await deactivateLicense();
  if (!res.removed) {
    console.log(dim("No active Pro license found on this machine."));
    return;
  }
  console.log(
    `${green("✓")} Local Pro license removed` +
      (res.remoteFreed ? " and machine slot freed." : dim(" (offline removal — contact support@sublessai.tech if you need a slot reset).")),
  );
}

function cmdLedger(flags: Record<string, string | true>) {
  if (!isPro()) {
    console.error(
      amber("Multi-plan quota ledger & weekly cap forecasting is a Lifetime Pro feature ($29 once, never recurring).\n") +
        `Buy at ${bold("https://sublessai.tech/buy")} then run ${bold("npx sublessai activate <KEY>")}.`,
    );
    process.exitCode = 1;
    return;
  }
  if (flags.reset) {
    resetLedger();
    console.log(green("✓") + " Local usage ledger cleared.");
    return;
  }
  const claudePlan = flags.plan === "claude-max" ? "claude-max" : "claude-pro";
  const summaries = summarizeLedger(claudePlan);
  console.log(bold("SublessAI Pro · Local Multi-Plan Quota Ledger"));
  for (const s of summaries) {
    console.log(`\n  ${bold(s.label)} ${dim(`(${s.calls5h} calls / 5h · ${s.calls7d} calls / 7d)`)}`);
    console.log(`  5H window  ${bar(s.windowPct, s.windowPct, 32)} ${fmtPct(s.windowPct)}% ${dim(`(~${fmtTokens(s.windowTokens)} tok)`)}`);
    console.log(`  7D weekly  ${bar(s.weekPct, s.weekPct, 32)} ${fmtPct(s.weekPct)}% ${dim(`(~${fmtTokens(s.weekTokens)} tok)`)}`);
    if (s.alert === "critical") console.log(red("  ! CRITICAL: approaching rate-limit wall — route subtasks to fallback model."));
    else if (s.alert === "warn") console.log(amber("  ! WARN: >60% of quota window consumed."));
  }
}

function cmdCache(pos: string[], flags: Record<string, string | true>) {
  let src = "";
  if (pos[0]) src = readFileSync(pos[0], "utf8");
  else if (!process.stdin.isTTY) src = readStdin();
  else {
    console.error("Usage: sublessai cache messages.json [--rewrite]");
    process.exitCode = 1;
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(src);
  } catch {
    const healed = healJson(src);
    if (!healed.ok) {
      console.error(red("Input is not valid JSON."));
      process.exitCode = 1;
      return;
    }
    parsed = JSON.parse(healed.output);
  }

  const report = analyzePromptCache(parsed);
  if (flags.rewrite) {
    if (!isPro()) {
      console.error(
        amber("Automatic prompt-cache rewriting (--rewrite) requires Lifetime Pro ($29 once).\n") +
          `Unlock at ${bold("https://sublessai.tech/buy")} → ${bold("npx sublessai activate <KEY>")}`,
      );
      process.exitCode = 1;
      return;
    }
    const out =
      parsed && typeof parsed === "object" && !Array.isArray(parsed) && Array.isArray((parsed as { messages?: unknown[] }).messages)
        ? { ...(parsed as Record<string, unknown>), messages: report.rewritten }
        : report.rewritten;
    process.stdout.write(JSON.stringify(out, null, 2) + "\n");
    process.stderr.write(
      dim(
        `rewrote static blocks first · cacheable prefix ${report.cacheablePrefixBefore} → ${report.cacheablePrefixAfter} tok (~${report.estimatedInputSavingsPct}% input discount)\n`,
      ),
    );
    return;
  }

  console.log(bold("Prompt-Cache Prefix Lint"));
  for (const b of report.blocks) {
    const status = b.dynamicReasons.length ? amber(`DYNAMIC (${b.dynamicReasons.join(", ")})`) : green("STATIC");
    console.log(`  [${b.index}] ${b.role.padEnd(8)} ~${String(b.tokensEst).padStart(5)} tok · ${status}`);
  }
  console.log(
    `\n  Cacheable prefix: ${bold(String(report.cacheablePrefixBefore))} / ${report.totalTokensEst} tok` +
      (report.estimatedInputSavingsPct > 0
        ? amber(` → reorder unlocks ~${report.estimatedInputSavingsPct}% input cost savings (run with --rewrite)`)
        : green(" · already optimal")),
  );
}

function cmdProxy(flags: Record<string, string | true>) {
  const port = flags.port ? Number(flags.port) : 7337;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(red("--port must be 1–65535"));
    process.exitCode = 1;
    return;
  }
  const heal = !!flags.heal;
  startLocalProxy(port, { healJsonResponses: heal });
  console.log(`${green("●")} ${bold(`SublessAI local proxy listening on http://127.0.0.1:${port}`)}`);
  console.log(`  ANTHROPIC_BASE_URL=http://127.0.0.1:${port}/anthropic`);
  console.log(`  OPENAI_BASE_URL=http://127.0.0.1:${port}/openai/v1`);
  console.log(dim(`  0 cloud logging · local ledger active · JSON self-heal=${heal ? "on" : "header x-sublessai-heal: 1"}`));
}

/* ───────── main ───────── */

export async function main(argv = process.argv.slice(2)) {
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
    case "activate":
      return await cmdActivate(pos, flags);
    case "deactivate":
      return await cmdDeactivate();
    case "ledger":
      return cmdLedger(flags);
    case "cache":
      return cmdCache(pos, flags);
    case "proxy":
      return cmdProxy(flags);
    default:
      console.error(red(`Unknown command "${cmd}".`) + "\n");
      console.log(HELP);
      process.exitCode = 1;
  }
}

void main();
