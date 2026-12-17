import type { ReactNode } from "react";

/** A "+" registration mark centred on a border intersection. */
export function Crosshair({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 11 11"
      className={`pointer-events-none absolute z-10 size-[11px] text-hairline-strong ${className}`}
    >
      <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

type PanelProps = {
  id?: string;
  index: string;
  title: string;
  meta?: string;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
};

/**
 * Module panel — every section of the page is mounted in one of these:
 * a mono label strip, hairline frame, and registration marks at the corners.
 */
export function Panel({ id, index, title, meta = "REV 1.0", children, className = "", labelledBy }: PanelProps) {
  return (
    <section id={id} aria-labelledby={labelledBy} className="relative scroll-mt-14">
      <div className="relative mx-auto max-w-[1440px] border-x border-hairline">
        <Crosshair className="-top-[6px] -left-[6px]" />
        <Crosshair className="-top-[6px] -right-[6px]" />
        <div className="flex h-10 items-center justify-between gap-4 border-y border-hairline px-4 text-ink-mute sm:px-6">
          <span className="label-mono flex min-w-0 items-center gap-3">
            <span className="text-ink-dim">[{index}]</span>
            <span aria-hidden="true" className="hidden h-px w-8 bg-hairline-strong sm:block" />
            <span className="truncate">{title}</span>
          </span>
          <span className="label-mono hidden shrink-0 sm:block">{meta}</span>
        </div>
        <div className={className}>{children}</div>
      </div>
    </section>
  );
}

/** Small mono key/value readout used across the page. */
export function Readout({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="label-mono text-ink-mute">{label}</span>
      <span className="font-mono text-sm text-ink tnum">{children}</span>
    </div>
  );
}
