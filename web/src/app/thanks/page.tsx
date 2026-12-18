import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SubpageShell } from "@/components/ui/subpage-shell";
import { ThanksOrderPanel } from "@/components/sections/thanks-order";

export const metadata: Metadata = {
  title: "Lifetime Pro Activated — SublessAI",
  description: "Activate your SublessAI Lifetime Pro license key locally in one command.",
};

export default function ThanksPage() {
  return (
    <SubpageShell
      index="PRO"
      eyebrow="Order confirmed · Lifetime Pro"
      title="Thank you. Your Lifetime Pro key is on its way."
      subtitle="Creem sends your unique license key immediately by email (and displays it on your receipt). Activate up to 3 machines locally — never recurring."
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Suspense
            fallback={
              <div className="border border-hairline bg-carbon p-6 font-mono text-[13px] text-ink-dim">
                npx sublessai@latest activate &lt;YOUR_LICENSE_KEY&gt;
              </div>
            }
          >
            <ThanksOrderPanel />
          </Suspense>
        </div>

        <aside className="flex flex-col gap-6 border border-hairline p-6 lg:col-span-5">
          <div>
            <div className="label-mono text-ink-mute">What Pro unlocks immediately</div>
            <ul className="mt-3 flex flex-col gap-2.5 text-sm text-ink-dim">
              <li>
                <span className="font-mono text-ink">01 · Semantic loop &amp; bloat guard</span> — catches near-duplicate
                commands and runaway stdout context dumps automatically inside hooks.
              </li>
              <li>
                <span className="font-mono text-ink">02 · Multi-plan quota ledger</span> — run{" "}
                <code className="font-mono text-ink">npx sublessai ledger</code> to inspect rolling 5-hour &amp; 7-day token
                burn across Claude Code and Codex CLI.
              </li>
              <li>
                <span className="font-mono text-ink">03 · Prompt-cache auto-rewrite</span> — run{" "}
                <code className="font-mono text-ink">npx sublessai cache --rewrite</code> to move static blocks ahead of
                volatile prefixes.
              </li>
              <li>
                <span className="font-mono text-ink">04 · Localhost API proxy</span> — run{" "}
                <code className="font-mono text-ink">npx sublessai proxy</code> for raw Anthropic/OpenAI scripts.
              </li>
            </ul>
          </div>

          <div className="border-t border-hairline pt-4 text-sm text-ink-dim">
            Need help or want to move an activation slot? Run{" "}
            <code className="font-mono text-ink">npx sublessai deactivate</code> on an old machine or email{" "}
            <a href="mailto:support@sublessai.tech" className="font-mono text-ink underline">
              support@sublessai.tech
            </a>
            . Read the full command reference in{" "}
            <Link href="/docs" className="font-mono text-ink underline">
              /docs
            </Link>
            .
          </div>
        </aside>
      </div>
    </SubpageShell>
  );
}
