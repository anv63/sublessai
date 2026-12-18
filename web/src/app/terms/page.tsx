import type { Metadata } from "next";
import { SubpageShell } from "@/components/ui/subpage-shell";

export const metadata: Metadata = {
  title: "Terms of Service & Refund Policy — SublessAI",
  description: "Terms of Service, licensing terms, and 14-day refund policy for SublessAI.",
};

export default function TermsPage() {
  return (
    <SubpageShell
      index="LEGAL"
      eyebrow="Terms of Service & Refund Policy"
      title="Clear terms. No recurring traps."
      subtitle="Effective December 18, 2026 · Questions or refund requests: support@sublessai.tech"
    >
      <div className="max-w-[70ch] flex flex-col gap-10 text-[15px] leading-relaxed text-ink-dim">
        <section>
          <h2 className="font-display text-xl font-medium text-ink">1. Software &amp; Licensing</h2>
          <p className="mt-3">
            <strong className="text-ink">Open-Source Core ($0):</strong> Licensed under the MIT License and distributed via npm (
            <code className="font-mono text-ink">sublessai</code>) and GitHub (<code className="font-mono text-ink">anv63/sublessai</code>).
          </p>
          <p className="mt-3">
            <strong className="text-ink">SublessAI Lifetime Pro ($29 USD one-time):</strong> Grants the purchaser a perpetual,
            non-exclusive license to activate and use SublessAI Pro features on up to <strong className="text-ink">3 personal or work machines</strong>{" "}
            simultaneously, including all future v0.x and v1.x updates at no recurring fee. You may transfer activations between
            machines using <code className="font-mono text-ink">npx sublessai deactivate</code>.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">2. Payments &amp; Merchant of Record</h2>
          <p className="mt-3">
            Payments are processed by <strong className="text-ink">Creem (creem.io)</strong> acting as our Merchant of Record,
            which handles payment processing, applicable VAT/sales taxes, receipts, and license key delivery.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">3. 14-Day No-Questions-Asked Refund Policy</h2>
          <p className="mt-3">
            If SublessAI Lifetime Pro does not fit your workflow for any reason within{" "}
            <strong className="text-ink">14 days of purchase</strong>, email{" "}
            <a href="mailto:support@sublessai.tech" className="font-mono text-ink underline">
              support@sublessai.tech
            </a>{" "}
            with your order email or Order ID and we will issue a full 100% refund and deactivate the license key.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-medium text-ink">4. Disclaimer &amp; Quota Estimates</h2>
          <p className="mt-3">
            SublessAI is provided &ldquo;as is&rdquo; without warranty of any kind. Quota predictions use indicative plan
            calibrations because AI providers do not publish fixed token caps and may change limits at any time. All hooks fail
            open (<code className="font-mono text-ink">exit 0</code>) on internal errors so they do not interrupt your tools.
          </p>
        </section>
      </div>
    </SubpageShell>
  );
}
