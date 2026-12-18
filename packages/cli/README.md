# sublessai

**Local-first AI quota guard.** A circuit breaker for runaway Claude Code / Codex CLI agent loops, a pre-flight quota predictor, and a zero-cost JSON healer. No API key. No account. No network calls.

```bash
npx sublessai init          # auto-detects Claude Code (~/.claude) and Codex CLI (~/.codex)
```

## What `init` does

1. Copies the CLI to `~/.sublessai/bin/` (so hooks keep working after the npx cache is cleared).
2. Merges hooks into your config (backup written to `*.sublessai.bak`; your own hooks are kept):
   - **Claude Code** `~/.claude/settings.json` → `PreToolUse`, `PostToolUse`, `PostToolUseFailure`
   - **Codex CLI** `~/.codex/hooks.json` → `PreToolUse`, `PostToolUse` *(then run `/hooks` inside codex to trust them)*
3. Every tool call is fingerprinted (tool name + input) into a small per-session ledger in `~/.sublessai/state/`.

When the agent repeats an **identical call that already failed 3×**, or makes the **same call 8× within 30 tool calls**, the `PreToolUse` hook exits with code **2** and tells the agent (via stderr) to stop and change approach. Any internal error fails open — the guard can never break your agent.

## Commands

| Command | |
|---|---|
| `sublessai init [--claude] [--codex] [--project] [--dry-run]` | Install hooks (user-level, or `./.claude` / `./.codex` with `--project`) |
| `sublessai remove [--claude] [--codex] [--project]` | Remove only sublessai hooks |
| `sublessai status` | Where it's armed + recent blocks |
| `sublessai predict "<task>" --scope small\|medium\|large --plans claude-pro,chatgpt-plus` | Best model you own + 5-hour / weekly burn range |
| `sublessai heal [file]` | Repair malformed LLM JSON (stdin or file) |
| `sublessai cache [messages.json] [--rewrite]` | Lint prompt blocks for cache-busting prefixes (`--rewrite` in Pro) |
| `sublessai proxy [--port 7337] [--heal]` | Local `127.0.0.1` proxy (`/anthropic` & `/openai`) for raw API scripts |
| `sublessai config --fail-limit 3 --repeat-limit 8 --window 30` | Tune the breaker |
| `sublessai activate <KEY>` / `deactivate` | Activate or transfer SublessAI Lifetime Pro (\$29 once at https://sublessai.tech/buy) |
| `sublessai ledger [--plan claude-pro\|claude-max]` | Pro: rolling 5-hour & 7-day multi-plan quota ledger |

`SUBLESSAI_DISABLE=1` bypasses the guard. `SUBLESSAI_HOME` relocates state.

## Notes

- Hooks call Node by absolute path. If you switch Node versions (nvm), re-run `npx sublessai init`.
- Overhead is one Node process start per tool call (~50–80 ms).
- Quota predictions use indicative plan calibrations — providers don't publish exact budgets.

MIT © sublessai.tech
