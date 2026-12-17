"use client";

import { motion, useSpring, useTransform } from "motion/react";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";

const SNAP = { type: "spring", stiffness: 700, damping: 40, mass: 0.6 } as const;

/* ───────────────────────── Switch ───────────────────────── */

export function Switch({
  checked,
  onChange,
  label,
  hint,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
  id?: string;
}) {
  const auto = useId();
  const sid = id ?? auto;
  return (
    <button
      type="button"
      role="switch"
      id={sid}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`group flex min-h-11 w-full items-center justify-between gap-3 border px-3 py-2 text-left transition-colors duration-150 ${
        checked
          ? "border-hairline-strong bg-anodized"
          : "border-hairline bg-transparent hover:border-hairline-strong"
      }`}
    >
      <span className="flex min-w-0 flex-col">
        <span className={`text-sm ${checked ? "text-ink" : "text-ink-dim group-hover:text-ink"}`}>{label}</span>
        {hint ? <span className="label-mono text-ink-mute">{hint}</span> : null}
      </span>
      <span
        aria-hidden="true"
        className={`relative flex h-5 w-9 shrink-0 items-center border px-[2px] transition-colors duration-150 ${
          checked ? "justify-end border-ink bg-ink" : "justify-start border-hairline-strong bg-obsidian"
        }`}
      >
        <motion.span
          layout
          transition={SNAP}
          className={`block size-3.5 ${checked ? "bg-obsidian" : "bg-ink-mute"}`}
        />
      </span>
    </button>
  );
}

/* ─────────────────────── Segmented control ─────────────────────── */

export type SegOption<T extends string> = { value: T; label: ReactNode; sub?: string };

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  layoutGroup,
  size = "md",
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  layoutGroup: string;
  size?: "sm" | "md";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + options.length) % options.length;
    else return;
    e.preventDefault();
    onChange(options[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex w-full border border-hairline-strong bg-obsidian p-[3px]">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`relative flex flex-1 flex-col items-center justify-center px-2 text-center transition-colors duration-150 ${
              size === "sm" ? "min-h-9" : "min-h-11 py-1.5"
            } ${active ? "text-obsidian" : "text-ink-dim hover:text-ink"}`}
          >
            {active ? (
              <motion.span
                layoutId={`seg-${layoutGroup}`}
                transition={SNAP}
                className="absolute inset-0 bg-ink"
                aria-hidden="true"
              />
            ) : null}
            <span className="relative font-mono text-[12px] leading-4 tracking-wide whitespace-nowrap">{o.label}</span>
            {o.sub ? (
              <span className={`relative label-mono ${active ? "text-obsidian/70" : "text-ink-mute"}`}>{o.sub}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────── Spring-driven number ─────────────────────── */

export function Ticker({
  value,
  format = (v) => Math.round(v).toString(),
  className = "",
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const spring = useSpring(value, { stiffness: 300, damping: 30 });
  const text = useTransform(spring, (v) => format(v));
  useEffect(() => {
    spring.set(value);
  }, [spring, value]);
  return <motion.span className={`tnum ${className}`}>{text}</motion.span>;
}

/* ─────────────────────── Segmented LED meter ───────────────────────
   Structure adapted from 21st.dev "Energy Meter" (educalvolpz):
   segment array + staggered fill + zone colouring. Re-skinned to our
   tokens: square segments, no glow, no pulse, hatched uncertainty band. */

export function SegMeter({
  low,
  high,
  segments = 40,
  label,
  disabled = false,
}: {
  low: number;
  high: number;
  segments?: number;
  label: string;
  disabled?: boolean;
}) {
  const step = 100 / segments;
  return (
    <div aria-hidden="true" className="w-full">
      <div className="flex h-7 w-full gap-[2px]" data-label={label}>
        {Array.from({ length: segments }, (_, i) => {
          const pos = (i + 1) * step;
          const zone = pos > 85 ? "red" : pos > 60 ? "amber" : "ink";
          const solid = !disabled && pos <= low + 0.0001;
          const band = !disabled && !solid && pos - step < high;
          const color =
            zone === "red" ? "bg-breaker text-breaker" : zone === "amber" ? "bg-signal text-signal" : "bg-ink text-ink";
          const bandColor = zone === "red" ? "text-breaker" : zone === "amber" ? "text-signal" : "text-ink-dim";
          return (
            <span
              key={i}
              style={{ transitionDelay: `${i * 12}ms` }}
              className={`relative flex-1 border transition-[background-color,border-color,opacity] duration-200 ${
                solid
                  ? `${color} border-transparent`
                  : band
                    ? `hatch border-current bg-transparent ${bandColor}`
                    : "border-hairline bg-graphite text-transparent"
              }`}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-ink-mute tnum">
        <span>0</span>
        <span>25</span>
        <span>50</span>
        <span className="text-signal/80">60</span>
        <span className="text-breaker/90">85</span>
        <span>100%</span>
      </div>
    </div>
  );
}
