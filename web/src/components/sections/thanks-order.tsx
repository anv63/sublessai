"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Copy } from "@phosphor-icons/react";

export function ThanksOrderPanel() {
  const params = useSearchParams();
  const orderId = params.get("order_id");
  const checkoutId = params.get("checkout_id");
  const [keyInput, setKeyInput] = useState("");
  const [copied, setCopied] = useState(false);

  const trimmed = keyInput.trim();
  const cmd = `npx sublessai@latest activate ${trimmed || "<YOUR_LICENSE_KEY>"}`;

  async function copyCmd() {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {(orderId || checkoutId) && (
        <div className="grid grid-cols-1 gap-4 border border-signal bg-signal-wash p-4 font-mono text-[12px] sm:grid-cols-2">
          {orderId && (
            <div>
              <div className="label-mono text-signal">Order ID</div>
              <div className="mt-1 text-ink break-all">{orderId}</div>
            </div>
          )}
          {checkoutId && (
            <div>
              <div className="label-mono text-signal">Checkout session</div>
              <div className="mt-1 text-ink break-all">{checkoutId}</div>
            </div>
          )}
        </div>
      )}

      <div className="border border-hairline-strong bg-carbon p-5 sm:p-6">
        <label htmlFor="license-key-input" className="label-mono block text-ink-mute">
          Step 1 · Paste the license key from your Creem receipt email (optional helper)
        </label>
        <input
          id="license-key-input"
          type="text"
          value={keyInput}
          onChange={(e) => setKeyInput(e.target.value)}
          placeholder="e.g. XXXX-XXXX-XXXX-XXXX"
          className="mt-2 min-h-11 w-full border border-hairline-strong bg-obsidian px-3 font-mono text-[13px] text-ink placeholder:text-ink-mute focus:border-ink focus:outline-none"
        />

        <div className="label-mono mt-6 text-ink-mute">Step 2 · Run once on your machine</div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <code className="flex min-h-11 flex-1 items-center overflow-x-auto border border-hairline bg-obsidian px-3 font-mono text-[13px] text-ink">
            {cmd}
          </code>
          <button
            type="button"
            onClick={copyCmd}
            className="inline-flex min-h-11 items-center justify-center gap-2 border border-ink bg-ink px-4 font-mono text-[12px] text-obsidian transition-colors hover:bg-transparent hover:text-ink"
          >
            {copied ? <Check weight="bold" className="size-4" /> : <Copy className="size-4" />}
            {copied ? "COPIED" : "COPY"}
          </button>
        </div>
        <p className="mt-3 text-sm text-ink-dim">
          Activation verifies your key once via <code className="font-mono text-ink">sublessai.tech/api/activate</code> and
          writes your local Pro certificate to <code className="font-mono text-ink">~/.sublessai/license.json</code>. After that,
          SublessAI makes zero network calls.
        </p>
      </div>
    </div>
  );
}
