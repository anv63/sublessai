"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "@phosphor-icons/react";
import { Segmented } from "@/components/ui/controls";

type Target = "claude" | "codex" | "proxy";

const TARGETS: Record<Target, { flag: string; writes: string }> = {
  claude: { flag: "--claude", writes: "~/.claude/settings.json · PreToolUse + PostToolUse(Failure) hooks" },
  codex: { flag: "--codex", writes: "~/.codex/hooks.json · PreToolUse + PostToolUse · trust via /hooks" },
  proxy: { flag: "--proxy", writes: "localhost proxy for raw API scripts · ships in v0.2" },
};

export function InstallBar() {
  const [target, setTarget] = useState<Target>("claude");
  const [copied, setCopied] = useState(false);
  const cmd = `npx sublessai init ${TARGETS[target].flag}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // Fallback for blocked clipboard API
      const ta = document.createElement("textarea");
      ta.value = cmd;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="w-full max-w-[640px] border border-hairline-strong bg-carbon">
      <div className="border-b border-hairline p-[3px]">
        <Segmented<Target>
          label="Install target"
          layoutGroup="install"
          size="sm"
          value={target}
          onChange={(v) => {
            setTarget(v);
            setCopied(false);
          }}
          options={[
            { value: "claude", label: "Claude Code" },
            { value: "codex", label: "Codex CLI" },
            { value: "proxy", label: "Local Proxy" },
          ]}
        />
      </div>
      <div className="flex items-stretch">
        <code className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-3 py-3.5 font-mono text-[13px] whitespace-nowrap text-ink sm:px-4 sm:text-[15px]">
          <span aria-hidden="true" className="text-ink-mute select-none">
            $
          </span>
          <span>npx sublessai init</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={target}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.1 } }}
              transition={{ duration: 0.2 }}
              className="text-ink-dim"
            >
              {TARGETS[target].flag}
            </motion.span>
          </AnimatePresence>
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied install command" : `Copy command: ${cmd}`}
          className={`flex min-w-12 items-center justify-center gap-2 border-l border-hairline-strong px-3 font-mono text-[12px] tracking-wide uppercase transition-colors duration-150 sm:min-w-[108px] sm:px-4 ${
            copied ? "bg-ink text-obsidian" : "text-ink hover:bg-anodized"
          }`}
        >
          {copied ? <Check aria-hidden="true" weight="bold" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div className="flex items-center gap-2 border-t border-hairline px-4 py-2">
        <span aria-hidden="true" className="text-ink-mute">
          →
        </span>
        <span className="label-mono truncate text-ink-mute normal-case tracking-normal">{TARGETS[target].writes}</span>
      </div>
      <span role="status" className="sr-only">
        {copied ? "Install command copied to clipboard" : ""}
      </span>
    </div>
  );
}
