import type { Metadata } from "next";
import { SubpageShell } from "@/components/ui/subpage-shell";

export const metadata: Metadata = {
  title: "Privacy Policy — SublessAI",
  description: "Local-first privacy policy for SublessAI CLI and sublessai.tech.",
};

export default function PrivacyPage() {
  return (
    <SubpageShell
      index="PRIVACY"
      eyebrow="Privacy Policy · Local-First"
      title="Zero bytes of your prompts or code ever leave your machine."
      subtitle="Effective December 18, 2026 · Contact: support@sublessai.tech"
    >
      <div className="max-w-[70ch] flex flex-col gap-10 text-[15px] leading-relaxed text-ink-dim">
        <section>
          <h2 className="font-display text-xl font-medium text-ink">1. CLI &amp; Hook Privacy (0 Telemetry)</h2>
          <p className="mt-3">
            The <code className="font-mono text-ink">sublessai</code> CLI and its Claude Code / Codex CLI hooks execute 100%
            locally on your computer. Prompts, source files, tool arguments, API keys, and hook payloads are never uploaded to
            SublessAI servers. Session fingerprints and quota ledgers live solely inside{" "}
            <code className="font-mono text-ink">~/.sublessai/</code> on your disk.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">2. License Activation</h2>
          <p className="mt-3">
            If you purchase Lifetime Pro and run <code className="font-mono text-ink">npx sublessai activate &lt;KEY&gt;</code>,
            the CLI sends a single HTTPS request containing only your license key and a hostname label to{" "}
            <code className="font-mono text-ink">sublessai.tech/api/activate</code>, which forwards validation to Creem&rsquo;s
            Licensing API. After activation writes <code className="font-mono text-ink">~/.sublessai/license.json</code>, the CLI
            makes no periodic phone-home requests.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">3. Website &amp; Checkout</h2>
          <p className="mt-3">
            The interactive Pre-Flight Predictor on <code className="font-mono text-ink">sublessai.tech</code> computes results
            entirely in your browser. Checkout and billing data (email, payment method, tax country) are collected and processed
            directly by our Merchant of Record, <strong className="text-ink">Creem (creem.io)</strong>. We never see or store
            your payment card numbers.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">4. Contact &amp; Data Requests</h2>
          <p className="mt-3">
            For any privacy questions, invoice inquiries, or data deletion requests relating to an order, contact{" "}
            <a href="mailto:support@sublessai.tech" className="font-mono text-ink underline">
              support@sublessai.tech
            </a>
            .
          </p>
        </section>
      </div>
    </SubpageShell>
  );
}
