import { homedir } from "node:os";
import { join } from "node:path";

/** All paths are resolved lazily so tests can override via env vars. */
export const paths = {
  home: () => process.env.SUBLESSAI_HOME ?? join(homedir(), ".sublessai"),
  state: () => join(paths.home(), "state"),
  bin: () => join(paths.home(), "bin"),
  log: () => join(paths.home(), "events.jsonl"),
  usageLedger: () => join(paths.home(), "ledger.jsonl"),
  license: () => join(paths.home(), "license.json"),
  config: () => join(paths.home(), "config.json"),
  claudeDir: () => process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"),
  claudeSettings: (project = false) =>
    project ? join(process.cwd(), ".claude", "settings.json") : join(paths.claudeDir(), "settings.json"),
  codexDir: () => process.env.CODEX_HOME ?? join(homedir(), ".codex"),
  codexHooks: (project = false) =>
    project ? join(process.cwd(), ".codex", "hooks.json") : join(paths.codexDir(), "hooks.json"),
};
