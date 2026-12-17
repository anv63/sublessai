/* Installs / removes the guard in Claude Code and Codex CLI hook configs.
   Only entries whose command contains "sublessai" are ever touched. */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { paths } from "./paths.js";

export type Client = "claude" | "codex";

type HookCmd = { type: "command"; command: string; timeout?: number; statusMessage?: string };
type HookGroup = { matcher?: string; hooks: HookCmd[] };
type HooksMap = Record<string, HookGroup[]>;
type SettingsFile = { hooks?: HooksMap; [k: string]: unknown };

const EVENTS: Record<Client, [event: string, phase: string][]> = {
  claude: [
    ["PreToolUse", "pre"],
    ["PostToolUse", "post"],
    ["PostToolUseFailure", "fail"],
  ],
  codex: [
    ["PreToolUse", "pre"],
    ["PostToolUse", "post"],
  ],
};

const MARK = "sublessai";

export function configPath(client: Client, project: boolean) {
  return client === "claude" ? paths.claudeSettings(project) : paths.codexHooks(project);
}

export function detectClients(): Client[] {
  const out: Client[] = [];
  if (existsSync(paths.claudeDir())) out.push("claude");
  if (existsSync(paths.codexDir())) out.push("codex");
  return out;
}

/** Copy the compiled CLI into ~/.sublessai/bin so hooks keep working after the npx cache is cleared. */
export function installRuntime(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const bin = paths.bin();
  mkdirSync(bin, { recursive: true });
  for (const f of readdirSync(here)) {
    if (f.endsWith(".js") && !f.endsWith(".test.js")) copyFileSync(join(here, f), join(bin, f));
  }
  writeFileSync(join(bin, "package.json"), JSON.stringify({ type: "module", private: true }) + "\n");
  return join(bin, "cli.js");
}

export function hookCommand(cliPath: string, phase: string, client: Client) {
  const q = (s: string) => `"${s.replace(/"/g, '\\"')}"`;
  return `${q(process.execPath)} ${q(cliPath)} guard ${phase} --client ${client} --by sublessai`;
}

function readJson(p: string): SettingsFile {
  if (!existsSync(p)) return {};
  const txt = readFileSync(p, "utf8").trim();
  if (!txt) return {};
  try {
    return JSON.parse(txt) as SettingsFile;
  } catch {
    throw new Error(`${p} is not valid JSON — fix or move it, then re-run. Nothing was changed.`);
  }
}

function stripOurs(hooks: HooksMap): HooksMap {
  const out: HooksMap = {};
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) {
      out[event] = groups;
      continue;
    }
    const kept = groups
      .map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !String(h.command ?? "").includes(MARK)) }))
      .filter((g) => g.hooks.length > 0);
    if (kept.length) out[event] = kept;
  }
  return out;
}

export type ChangeResult = { path: string; backup: string | null; before: string; after: string; changed: boolean };

function write(p: string, data: SettingsFile, dryRun: boolean): ChangeResult {
  const before = existsSync(p) ? readFileSync(p, "utf8") : "";
  const after = JSON.stringify(data, null, 2) + "\n";
  const changed = before.trim() !== after.trim();
  let backup: string | null = null;
  if (!dryRun && changed) {
    mkdirSync(dirname(p), { recursive: true });
    if (before) {
      backup = `${p}.sublessai.bak`;
      writeFileSync(backup, before);
    }
    writeFileSync(p, after);
  }
  return { path: p, backup, before, after, changed };
}

export function installHooks(client: Client, cliPath: string, opts: { project?: boolean; dryRun?: boolean } = {}): ChangeResult {
  const p = configPath(client, !!opts.project);
  const data = readJson(p);
  const hooks = stripOurs(data.hooks ?? {});
  for (const [event, phase] of EVENTS[client]) {
    const group: HookGroup = {
      ...(client === "claude" ? { matcher: "*" } : {}),
      hooks: [{ type: "command", command: hookCommand(cliPath, phase, client), timeout: 10 }],
    };
    hooks[event] = [...(hooks[event] ?? []), group];
  }
  data.hooks = hooks;
  return write(p, data, !!opts.dryRun);
}

export function removeHooks(client: Client, opts: { project?: boolean; dryRun?: boolean } = {}): ChangeResult {
  const p = configPath(client, !!opts.project);
  if (!existsSync(p)) return { path: p, backup: null, before: "", after: "", changed: false };
  const data = readJson(p);
  const hooks = stripOurs(data.hooks ?? {});
  if (Object.keys(hooks).length) data.hooks = hooks;
  else delete data.hooks;
  return write(p, data, !!opts.dryRun);
}

export function isInstalled(client: Client, project = false): boolean {
  const p = configPath(client, project);
  try {
    return readFileSync(p, "utf8").includes(MARK);
  } catch {
    return false;
  }
}
