import type { Metadata } from "next";
import { SubpageShell } from "@/components/ui/subpage-shell";

export const metadata: Metadata = {
  title: "Documentation — SublessAI CLI",
  description:
    "CLI reference and hook setup guide for SublessAI: circuit-breaker hooks for Claude Code and Codex CLI, quota prediction, JSON repair, and Lifetime Pro activation.",
};

const COMMANDS: [string, string, string][] = [
  [
    "npx sublessai init [--claude] [--codex] [--project]",
    "Core",
    "Copies the runtime to ~/.sublessai/bin and merges PreToolUse / PostToolUse hooks into ~/.claude/settings.json and/or ~/.codex/hooks.json (creating a .sublessai.bak backup first).",
  ],
  [
    "npx sublessai status",
    "Core",
    "Displays active hook installations, current Pro license state, breaker thresholds, and recent loop blocks.",
  ],
  [
    'npx sublessai predict "<task>" --scope small|medium|large --plans claude-pro,chatgpt-plus',
    "Core",
    "Recommends the best model you already own, a cheaper fallback, calibrated 5-hour & weekly burn ranges, and API-equivalent cost.",
  ],
  [
    "npx sublessai heal [file.json]",
    "Core",
    "Repairs malformed LLM JSON (markdown fences, trailing commas, unquoted keys, single quotes, Python literals, truncated brackets) from a file or stdin.",
  ],
  [
    "npx sublessai config [--fail-limit 3] [--same-outcome-limit 4] [--repeat-limit 8] [--debug on|off]",
    "Core",
    "Views or updates local circuit-breaker thresholds stored in ~/.sublessai/config.json.",
  ],
  [
    "npx sublessai remove [--claude] [--codex] [--project]",
    "Core",
    "Cleanly removes only SublessAI hook entries while preserving all your other settings.",
  ],
  [
    "npx sublessai activate <LICENSE_KEY>",
    "Pro",
    "Activates SublessAI Lifetime Pro on this machine (up to 3 machines per key) and writes ~/.sublessai/license.json. Zero network calls afterward.",
  ],
  [
    "npx sublessai deactivate",
    "Pro",
    "Frees this machine's activation slot so you can move it to another device.",
  ],
  [
    "npx sublessai ledger [--plan claude-pro|claude-max|chatgpt-plus] [--reset]",
    "Pro",
    "Shows your local multi-plan quota ledger across Claude Code, Codex CLI, and proxy sessions with rolling 5-hour window and 7-day weekly cap forecasts.",
  ],
  [
    "npx sublessai cache [messages.json] [--rewrite]",
    "Core / Pro",
    "Lints prompt message arrays for cache-busting dynamic prefixes (timestamps, UUIDs). With --rewrite (Pro), outputs reordered static-first JSON for 50–90% cache discounts.",
  ],
  [
    "npx sublessai proxy [--port 7337]",
    "Core / Pro",
    "Starts a local 127.0.0.1 proxy (/anthropic and /openai) for raw API scripts with local token ledger tracking and optional JSON self-healing.",
  ],
];

export default function DocsPage() {
  return (
    <SubpageShell
      index="DOCS"
      eyebrow="CLI Manual · v0.2"
      title="Zero accounts. One local binary."
      subtitle="SublessAI runs entirely on your machine via Node.js (>= 18.17). Every state file lives in ~/.sublessai and can be inspected or deleted at any time."
    >
      <div className="flex flex-col gap-14">
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="label-mono text-ink-mute">01 · Quickstart</div>
            <h2 className="font-display mt-2 text-2xl font-medium text-ink">Install in 30 seconds</h2>
          </div>
          <div className="flex flex-col gap-4 lg:col-span-8">
            <pre className="overflow-x-auto border border-hairline-strong bg-carbon p-4 font-mono text-[13px] leading-6 text-ink">
{`# Auto-detect Claude Code (~/.claude) and Codex CLI (~/.codex)
npx sublessai@latest init

# Or target one client explicitly
npx sublessai@latest init --claude
npx sublessai@latest init --codex`}
            </pre>
            <p className="text-[15px] leading-relaxed text-ink-dim">
              <strong className="text-ink">Codex CLI trust step:</strong> OpenAI Codex skips newly added hooks until you trust
              their hash once. Launch <code className="font-mono text-ink">codex</code>, run{" "}
              <code className="font-mono text-ink">/hooks</code>, and confirm <code className="font-mono text-ink">PreToolUse</code>{" "}
              and <code className="font-mono text-ink">PostToolUse</code> are active.
            </p>
          </div>
        </section>

        <section className="border-t border-hairline pt-12">
          <div className="label-mono text-ink-mute">02 · Command Reference</div>
          <h2 className="font-display mt-2 text-2xl font-medium text-ink">All CLI commands</h2>
          <div className="mt-6 border border-hairline-strong">
            {COMMANDS.map(([cmd, tier, desc], i) => (
              <div
                key={cmd}
                className={`grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-12 lg:items-baseline ${i ? "border-t border-hairline" : ""}`}
              >
                <code className="font-mono text-[13px] text-ink lg:col-span-5 break-words">{cmd}</code>
                <span className="label-mono w-fit border border-hairline-strong px-1.5 py-0.5 text-ink-dim lg:col-span-1">
                  {tier}
                </span>
                <p className="text-sm leading-relaxed text-ink-dim lg:col-span-6">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 border-t border-hairline pt-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="label-mono text-ink-mute">03 · Environment &amp; Files</div>
            <h2 className="font-display mt-2 text-2xl font-medium text-ink">Fail-open guarantees</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
            <div className="border border-hairline p-5">
              <div className="font-mono text-[13px] text-ink">SUBLESSAI_DISABLE=1</div>
              <p className="mt-2 text-sm text-ink-dim">
                Temporarily bypasses the circuit breaker for a single agent session without uninstalling hooks.
              </p>
            </div>
            <div className="border border-hairline p-5">
              <div className="font-mono text-[13px] text-ink">~/.sublessai/</div>
              <p className="mt-2 text-sm text-ink-dim">
                Holds <code className="font-mono text-ink">bin/</code>, per-session <code className="font-mono text-ink">state/</code>,{" "}
                <code className="font-mono text-ink">events.jsonl</code>, <code className="font-mono text-ink">ledger.jsonl</code>, and{" "}
                <code className="font-mono text-ink">license.json</code>.
              </p>
            </div>
          </div>
        </section>
      </div>
    </SubpageShell>
  );
}
