import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { Crosshair } from "@/components/ui/panel";

const GITHUB = "https://github.com/anv63/sublessai";

export function SubpageShell({
  index,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  index: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-obsidian text-ink">
      <header className="sticky top-0 z-50 border-b border-hairline bg-obsidian">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 border-x border-hairline px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-3" aria-label="SublessAI home">
              <span aria-hidden="true" className="grid size-6 grid-cols-2 grid-rows-2 gap-[2px] border border-ink p-[3px]">
                <span className="bg-ink" />
                <span />
                <span />
                <span className="bg-ink" />
              </span>
              <span className="font-mono text-[14px] tracking-[0.04em] text-ink">
                SUBLESS<span className="text-ink-mute">/</span>AI
              </span>
            </Link>
            <Link
              href="/"
              className="hidden items-center gap-1.5 border-l border-hairline pl-4 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink sm:inline-flex"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" /> Overview
            </Link>
          </div>
          <nav aria-label="Secondary" className="flex items-center gap-2 sm:gap-3">
            <Link href="/docs" className="px-2 py-2 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
              Docs
            </Link>
            <a
              href={GITHUB}
              className="hidden min-h-10 items-center gap-2 px-2 font-mono text-[12px] text-ink-dim transition-colors hover:text-ink sm:flex"
            >
              <GithubLogo aria-hidden="true" className="size-4" /> GitHub
            </a>
            <a
              href="/buy"
              className="inline-flex min-h-10 items-center border border-ink bg-ink px-3 font-mono text-[12px] text-obsidian transition-colors hover:bg-transparent hover:text-ink"
            >
              Lifetime $29
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="relative mx-auto max-w-[1440px] border-x border-hairline">
          <Crosshair className="-top-[6px] -left-[6px]" />
          <Crosshair className="-top-[6px] -right-[6px]" />
          <div className="flex h-10 items-center justify-between gap-4 border-b border-hairline px-4 text-ink-mute sm:px-6">
            <span className="label-mono flex items-center gap-3">
              <span className="text-ink-dim">[{index}]</span>
              <span aria-hidden="true" className="hidden h-px w-8 bg-hairline-strong sm:block" />
              <span>{eyebrow}</span>
            </span>
            <span className="label-mono hidden sm:block">SUBLESSAI.TECH</span>
          </div>
          <div className="border-b border-hairline px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <h1 className="display-tight text-[clamp(2.4rem,5vw,4.5rem)] text-balance text-ink">{title}</h1>
            <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-ink-dim">{subtitle}</p>
          </div>
          <div className="px-4 py-12 sm:px-6 lg:px-8 lg:py-16">{children}</div>
        </div>
      </main>

      <footer className="relative">
        <div className="relative mx-auto max-w-[1440px] border-x border-t border-hairline">
          <Crosshair className="-top-[6px] -left-[6px]" />
          <Crosshair className="-top-[6px] -right-[6px]" />
          <nav aria-label="Footer" className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
            <span className="label-mono text-ink-mute">sublessai.tech · © 2026</span>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/" className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
                Home
              </Link>
              <Link href="/docs" className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
                Docs
              </Link>
              <Link href="/terms" className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
                Terms &amp; Refunds
              </Link>
              <Link href="/privacy" className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink">
                Privacy
              </Link>
              <a
                href="mailto:support@sublessai.tech"
                className="font-mono text-[12px] text-ink-dim transition-colors hover:text-ink"
              >
                support@sublessai.tech
              </a>
            </div>
          </nav>
        </div>
      </footer>
    </div>
  );
}
