import type { ReactNode } from "react";
import { ArrowDown, ArrowUpRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { Crosshair, Panel } from "@/components/ui/panel";
import { Reveal } from "@/components/ui/reveal";
import { InstallBar } from "@/components/sections/install-bar";
import { LoopTerminal } from "@/components/sections/loop-terminal";
import { Predictor } from "@/components/sections/predictor";
import { ModuleRack } from "@/components/sections/module-rack";
import { SetupDiff } from "@/components/sections/setup-diff";

const GITHUB = "https://github.com/anv63/sublessai";
const DOCS = "/docs";

function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-obsidian">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 border-x border-hairline px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-3" aria-label="SublessAI home">
          <span aria-hidden="true" className="grid size-6 grid-cols-2 grid-rows-2 gap-[2px] border border-ink p-[3px]">
            <span className="bg-ink" />
            <span />
            <span />
            <span className="bg-ink" />
          </span>
          <span className="font-mono text-[14px] tracking-[0.04em] text-ink">
            SUBLESS<span className="text-ink-mute">/</span>AI
          </span>
        </a>
        <span className="label-mono hidden items-center gap-2 text-ink-mute xl:flex">
          <span aria-hidden="true" className="size-1.5 bg-ink" />
          Local · 0 cloud calls · v1.0
        </span>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {[
            ["Predictor", "#predictor"],
            ["Modules", "#modules"],
            ["Setup", "#setup"],
            ["Pricing", "#pricing"],
            ["Docs", DOCS],
          ].map(([l, h]) => (
            <a key={h} href={h} className="px-3 py-2 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
              {l}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            href={GITHUB}
            className="hidden min-h-10 items-center gap-2 px-2 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink sm:flex"
          >
            <GithubLogo aria-hidden="true" className="size-4" /> GitHub
          </a>
          <a
            href="#pricing"
            className="inline-flex min-h-10 items-center border border-ink bg-ink px-3 font-mono text-[12px] text-obsidian transition-colors hover:bg-transparent hover:text-ink"
          >
            Lifetime $29
          </a>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative">
      <div className="relative mx-auto max-w-[1440px] border-x border-hairline">
        <div className="pointer-events-none absolute inset-0 etched-grid opacity-40" aria-hidden="true" />
        <div className="relative grid grid-cols-1 gap-12 px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="flex flex-col lg:col-span-7">
            <Reveal>
              <p className="label-mono flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-mute">
                <span className="text-ink-dim">[00]</span>
                <span>Zero subscription</span>
                <span aria-hidden="true">·</span>
                <span>Local-first</span>
                <span aria-hidden="true">·</span>
                <span>No API key</span>
              </p>
            </Reveal>
            <h1 id="hero-title" className="display-tight mt-6 text-[clamp(2.6rem,5.4vw,5.25rem)] text-balance text-ink">
              Know the burn before you hit Enter.
              <span className="mt-1 block text-ink-mute">Kill the loop before it hits your cap.</span>
            </h1>
            <Reveal delay={0.08}>
              <p className="mt-6 max-w-[56ch] text-[17px] leading-relaxed text-ink-dim">
                SublessAI is a local quota guard for <span className="text-ink">Claude Code</span>,{" "}
                <span className="text-ink">Codex CLI</span> and raw API scripts. It predicts how much of your 5-hour and weekly
                limit a task will burn, picks the best model you already pay for, and trips a circuit breaker the moment an agent
                starts looping.
              </p>
            </Reveal>
            <Reveal delay={0.14} className="mt-8">
              <InstallBar />
            </Reveal>
            <Reveal delay={0.2}>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a href="#predictor" className="group inline-flex min-h-11 items-center gap-2 font-mono text-[13px] text-ink">
                  <span className="border-b border-hairline-strong pb-0.5 transition-colors group-hover:border-ink">Run a pre-flight check</span>
                  <ArrowDown aria-hidden="true" className="size-4 transition-transform group-hover:translate-y-0.5" />
                </a>
                <a href="#pricing" className="group inline-flex min-h-11 items-center gap-2 font-mono text-[13px] text-ink-dim hover:text-ink">
                  Lifetime Pro · $29 once, never recurring
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
              </div>
            </Reveal>
          </div>
          <div className="lg:col-span-5 lg:pt-2">
            <Reveal delay={0.1}>
              <div className="label-mono mb-3 flex items-center justify-between text-ink-mute">
                <span>Live · loop-breaker simulation</span>
                <span className="hidden sm:inline">Claude Pro · 5H window</span>
              </div>
              <LoopTerminal />
            </Reveal>
          </div>
        </div>
        <div className="relative grid grid-cols-2 border-t border-hairline sm:grid-cols-4">
          {[
            ["Hooks", "PreToolUse · PostToolUseFailure"],
            ["Clients", "Claude Code · Codex CLI · API"],
            ["Data egress", "0 bytes · fully local"],
            ["Price", "$0 core · $29 lifetime"],
          ].map(([k, v], i) => (
            <div key={k} className={`flex flex-col gap-1 px-4 py-4 sm:px-6 ${i % 2 ? "border-l border-hairline" : ""} ${i > 1 ? "border-t border-hairline sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}>
              <span className="label-mono text-ink-mute">{k}</span>
              <span className="font-mono text-[12px] text-ink-dim sm:text-[13px]">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHead({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 px-4 pt-16 pb-10 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:pt-24 lg:pb-14">
      <Reveal className="lg:col-span-7">
        <p className="label-mono text-ink-mute">{eyebrow}</p>
        <h2 id={id} className="display-tight mt-4 text-[clamp(2.25rem,4.4vw,4.25rem)] text-balance text-ink">
          {title}
        </h2>
      </Reveal>
      <Reveal delay={0.06} className="self-end lg:col-span-5">
        <p className="max-w-[52ch] text-[16px] leading-relaxed text-ink-dim">{children}</p>
      </Reveal>
    </div>
  );
}

const PRICING_ROWS: [string, boolean | string, boolean | string][] = [
  ["Native hooks for Claude Code & Codex CLI", true, true],
  ["Loop breaker · repeat-signature detection", true, true],
  ["Semantic loop + context-bloat detection", false, true],
  ["Pre-flight model & quota predictor (CLI)", true, true],
  ["Multi-plan quota ledger · Claude + Codex + API", false, true],
  ["Weekly cap forecasting & threshold alerts", false, true],
  ["Prompt-cache linting", true, true],
  ["Automatic cache-order rewrite", false, true],
  ["JSON self-healer · CLI + wrappers", true, true],
  ["Local proxy for raw API scripts", true, true],
  ["Updates", "Community", "Lifetime"],
  ["Cloud logging", "None", "None"],
];

function Cell({ v }: { v: boolean | string }) {
  if (typeof v === "string") return <span className="font-mono text-[12px] text-ink">{v}</span>;
  return v ? (
    <span className="font-mono text-[13px] text-ink" aria-label="Included">
      ●
    </span>
  ) : (
    <span className="font-mono text-[13px] text-ink-mute" aria-label="Not included">
      —
    </span>
  );
}

function Pricing() {
  return (
    <div className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
      <div className="grid grid-cols-1 border border-hairline-strong lg:grid-cols-12">
        {/* plan heads */}
        <div className="hidden border-r border-hairline p-8 lg:col-span-4 lg:flex lg:flex-col lg:justify-between lg:gap-8">
          <span className="label-mono text-ink-mute">Spec sheet · per seat, forever</span>
          <div className="flex flex-col gap-4">
            <span className="label-mono text-ink-mute">12-month cost</span>
            {[
              ["Typical $20/mo AI add-on", 240, "$240"],
              ["SublessAI Lifetime Pro", 29, "$29"],
              ["SublessAI Core", 0, "$0"],
            ].map(([l, v, s]) => (
              <div key={l as string} className="flex flex-col gap-1.5">
                <div className="flex justify-between font-mono text-[12px]">
                  <span className="text-ink-dim">{l}</span>
                  <span className="text-ink tnum">{s}</span>
                </div>
                <div className="h-1.5 bg-graphite" aria-hidden="true">
                  <div className={`h-full ${(v as number) > 100 ? "bg-hairline-strong" : "bg-ink"}`} style={{ width: `${Math.max(0.6, ((v as number) / 240) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5 border-b border-hairline p-6 sm:p-8 lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between">
            <span className="label-mono text-ink-mute">Open-Source Core</span>
            <span className="label-mono border border-hairline-strong px-1.5 py-0.5 text-ink-dim">MIT</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="display-tight text-7xl text-ink">$0</span>
            <span className="font-mono text-[13px] text-ink-mute">forever</span>
          </div>
          <p className="text-sm text-ink-dim">Local CLI, native hooks, loop breaker, predictor and JSON healer. Yours to fork.</p>
          <a
            href={GITHUB}
            className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 border border-hairline-strong font-mono text-[13px] text-ink transition-colors hover:border-ink"
          >
            <GithubLogo aria-hidden="true" className="size-4" /> npx sublessai init
          </a>
        </div>
        <div className="relative flex flex-col gap-5 bg-carbon p-6 sm:p-8 lg:col-span-4">
          <div className="flex items-center justify-between">
            <span className="label-mono text-ink">Lifetime Pro</span>
            <span className="label-mono border border-ink px-1.5 py-0.5 text-ink">One-time</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="display-tight text-7xl text-ink">$29</span>
            <span className="font-mono text-[13px] text-ink-mute">once · never recurring</span>
          </div>
          <p className="text-sm text-ink-dim">Everything in Core, plus semantic loop detection, multi-plan ledger, weekly forecasting and cache auto-rewrite.</p>
          <a
            href="/buy"
            className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 border border-ink bg-ink font-mono text-[13px] text-obsidian transition-colors hover:bg-transparent hover:text-ink"
          >
            Buy Lifetime Pro — $29 <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        </div>

        {/* table */}
        <div className="border-t border-hairline-strong lg:col-span-12">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Feature comparison between Open-Source Core and Lifetime Pro</caption>
            <thead className="lg:sr-only">
              <tr className="border-b border-hairline">
                <th scope="col" className="label-mono px-4 py-2.5 font-normal text-ink-mute sm:px-8">Feature</th>
                <th scope="col" className="label-mono border-l border-hairline px-4 py-2.5 text-center font-normal text-ink-mute sm:px-8 sm:text-left">Core</th>
                <th scope="col" className="label-mono border-l border-hairline bg-carbon px-4 py-2.5 text-center font-normal text-ink sm:px-8 sm:text-left">Pro</th>
              </tr>
            </thead>
            <tbody>
              {PRICING_ROWS.map(([f, a, b], i) => (
                <tr key={f} className={i ? "border-t border-hairline" : ""}>
                  <th scope="row" className="px-4 py-3 text-sm font-normal text-ink-dim sm:px-8 lg:w-1/3">
                    {f}
                  </th>
                  <td className="w-20 border-l border-hairline px-4 py-3 text-center sm:w-auto sm:px-8 sm:text-left lg:w-1/3">
                    <Cell v={a} />
                  </td>
                  <td className="w-20 border-l border-hairline bg-carbon px-4 py-3 text-center sm:w-auto sm:px-8 sm:text-left lg:w-1/3">
                    <Cell v={b} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* pays-for-itself callout */}
      <Reveal>
        <div className="mt-6 grid border border-signal bg-signal-wash md:grid-cols-12">
          <div className="flex items-center gap-3 border-b border-signal/40 p-5 md:col-span-4 md:border-r md:border-b-0 md:p-6">
            <span aria-hidden="true" className="size-2 bg-signal" />
            <span className="font-display text-2xl font-medium tracking-[-0.02em] text-signal">Pays for itself in 1 killed loop.</span>
          </div>
          <div className="grid grid-cols-1 gap-4 p-5 font-mono text-[12px] text-ink-dim sm:grid-cols-3 md:col-span-8 md:p-6 tnum">
            <div>
              <div className="label-mono text-ink-mute">Runaway loop</div>
              <div className="mt-1 text-ink">40 turns × 150k ctx</div>
            </div>
            <div>
              <div className="label-mono text-ink-mute">Burn @ $5 / $25 per Mtok</div>
              <div className="mt-1 text-ink">6.0M in + 0.4M out ≈ $40</div>
            </div>
            <div>
              <div className="label-mono text-ink-mute">vs. Lifetime Pro</div>
              <div className="mt-1 text-signal">$29 once → net +$11</div>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function Manifesto() {
  const lines = [
    "Your agent doesn’t know it’s stuck.",
    "Your plan doesn’t warn you before the wall.",
    "Your API bill arrives after the damage.",
  ];
  return (
    <div className="px-4 py-16 sm:px-6 lg:px-8 lg:py-28">
      <h2 id="manifesto-title" className="display-tight text-[clamp(3rem,9vw,9.5rem)] text-ink">
        <Reveal as="span" className="block">
          Stop bleeding quota.
        </Reveal>
        <Reveal as="span" delay={0.08} className="block text-ink-mute">
          &amp; subscriptions.
        </Reveal>
      </h2>
      <div className="mt-16 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <ol className="flex flex-col lg:col-span-7">
          {lines.map((l, i) => (
            <Reveal as="li" key={l} delay={i * 0.06} className="flex items-baseline gap-5 border-t border-hairline py-5">
              <span className="font-mono text-[12px] text-ink-mute tnum">0{i + 1}</span>
              <span className="font-display text-[clamp(1.4rem,2.4vw,2.1rem)] font-medium tracking-[-0.025em] text-ink-dim">{l}</span>
            </Reveal>
          ))}
        </ol>
        <Reveal className="flex flex-col justify-end gap-6 lg:col-span-5">
          <p className="max-w-[46ch] text-[17px] leading-relaxed text-ink-dim">
            SublessAI is an instrument, not a service. It measures before you spend, breaks the circuit when you loop, and never
            phones home. <span className="text-ink">No account. No API key. No monthly fee. One command.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={GITHUB}
              className="inline-flex min-h-11 items-center gap-2 border border-ink bg-ink px-4 font-mono text-[13px] text-obsidian transition-colors hover:bg-transparent hover:text-ink"
            >
              <GithubLogo aria-hidden="true" className="size-4" /> Star on GitHub
            </a>
            <a
              href={DOCS}
              className="inline-flex min-h-11 items-center gap-2 border border-hairline-strong px-4 font-mono text-[13px] text-ink transition-colors hover:border-ink"
            >
              Read the docs <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

function Footer() {
  const cells: [string, ReactNode][] = [
    ["Model", "SBL-1 quota instrument"],
    ["Version", "v1.0.0 · build 7f3a1c2"],
    ["License", "MIT core · Pro lifetime"],
    ["Telemetry", "None. Ever."],
  ];
  return (
    <footer className="relative">
      <div className="relative mx-auto max-w-[1440px] border-x border-t border-hairline">
        <Crosshair className="-top-[6px] -left-[6px]" />
        <Crosshair className="-top-[6px] -right-[6px]" />
        <div className="grid grid-cols-2 lg:grid-cols-6">
          <div className="col-span-2 flex flex-col justify-between gap-6 border-b border-hairline p-6 lg:border-r lg:border-b-0">
            <span className="font-mono text-[15px] tracking-[0.04em] text-ink">
              SUBLESS<span className="text-ink-mute">/</span>AI
            </span>
            <span className="label-mono text-ink-mute">sublessai.tech · © 2026</span>
          </div>
          {cells.map(([k, v], i) => (
            <div key={k} className={`flex flex-col gap-1 border-b border-hairline p-6 lg:border-b-0 ${i % 2 === 0 ? "border-r" : ""} lg:border-r`}>
              <span className="label-mono text-ink-mute">{k}</span>
              <span className="font-mono text-[12px] text-ink-dim">{v}</span>
            </div>
          ))}
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-hairline px-6 py-4">
          {[
            ["GitHub", GITHUB],
            ["Docs", DOCS],
            ["Changelog", `${GITHUB}/releases`],
            ["Terms & Refunds", "/terms"],
            ["Privacy", "/privacy"],
            ["support@sublessai.tech", "mailto:support@sublessai.tech"],
          ].map(([l, h]) => (
            <a key={l} href={h} className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
              {l}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <>
      <a href="#predictor" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-ink focus:px-3 focus:py-2 focus:text-obsidian">
        Skip to predictor
      </a>
      <Nav />
      <main>
        <Hero />

        <Panel id="predictor" index="01" title="Pre-flight · Model advisor & quota burn predictor" meta="Zero login · runs in your browser" labelledBy="predictor-title">
          <SectionHead id="predictor-title" eyebrow="Flagship tool" title="Pre-flight every prompt.">
            Describe the task, set the scope, toggle what you already pay for. The predictor picks the single best model you own and
            forecasts how much of your 5-hour window and weekly cap it will burn — as an honest range, not a guess dressed as a number.
          </SectionHead>
          <div className="border-t border-hairline">
            <Predictor />
          </div>
          <p className="label-mono border-t border-hairline px-4 py-3 text-ink-mute normal-case tracking-normal sm:px-6 lg:px-8">
            Plan capacities are indicative calibrations — providers don’t publish exact budgets. API figures use public list prices.
          </p>
        </Panel>

        <Panel id="modules" index="02" title="Architecture · 4 core modules" meta="Select a unit" labelledBy="modules-title">
          <SectionHead id="modules-title" eyebrow="Inside the instrument" title="Four modules. One local binary.">
            Each unit runs on your machine and plugs into the tools you already use. Pick one to see it work — every schematic below is live.
          </SectionHead>
          <div className="border-t border-hairline">
            <ModuleRack />
          </div>
        </Panel>

        <Panel id="setup" index="03" title="Setup · zero-friction install" meta="~30 seconds" labelledBy="setup-title">
          <SectionHead id="setup-title" eyebrow="How it works" title="One command. A local guard, wired in.">
            <code className="font-mono text-[14px] text-ink">npx sublessai init</code> detects your tools and registers a lightweight local guard. 100% local
            privacy — no proxy servers in the cloud, no logging, nothing to sign up for.
          </SectionHead>
          <div className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
            <ol className="mb-6 grid border border-hairline sm:grid-cols-3">
              {[
                ["Detect", "Finds ~/.claude and ~/.codex automatically"],
                ["Register", "Merges hooks into your config, with a backup"],
                ["Guard", "Every tool call checked locally · fails open"],
              ].map(([k, v], i) => (
                <li key={k} className={`flex gap-4 p-4 sm:p-5 ${i ? "border-t border-hairline sm:border-t-0 sm:border-l" : ""}`}>
                  <span className="font-mono text-[12px] text-ink-mute tnum">0{i + 1}</span>
                  <span className="flex flex-col gap-1">
                    <span className="font-mono text-[13px] text-ink">{k}</span>
                    <span className="text-sm text-ink-dim">{v}</span>
                  </span>
                </li>
              ))}
            </ol>
            <SetupDiff />
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 border border-hairline px-4 py-3 sm:px-5">
              <span className="label-mono text-ink">0 bytes leave your machine</span>
              <span className="label-mono text-ink-mute">No account</span>
              <span className="label-mono text-ink-mute">No API key</span>
              <span className="label-mono text-ink-mute">Uninstall: npx sublessai remove</span>
            </div>
          </div>
        </Panel>

        <Panel id="pricing" index="04" title="Pricing · anti-subscription" meta="No recurring charges" labelledBy="pricing-title">
          <SectionHead id="pricing-title" eyebrow="Two tiers. Zero renewals." title="Pay once, or never.">
            The tools that protect you from subscription burn shouldn’t be another subscription. Core is free and open source forever.
            Pro is a single $29 payment.
          </SectionHead>
          <Pricing />
        </Panel>

        <Panel id="manifesto" index="05" title="Manifesto" meta="EOF" labelledBy="manifesto-title">
          <Manifesto />
        </Panel>
      </main>
      <Footer />
    </>
  );
}
