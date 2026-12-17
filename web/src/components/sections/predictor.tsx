"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Warning } from "@phosphor-icons/react";
import { Segmented, SegMeter, Switch, Ticker } from "@/components/ui/controls";
import {
  ASSETS,
  PRESETS,
  fmtPct,
  fmtTokens,
  fmtUsd,
  predict,
  type Asset,
  type Category,
  type Scope,
} from "@/lib/predict";

const zoneText = (v: number) => (v > 85 ? "text-breaker" : v > 60 ? "text-signal" : "text-ink");

function StepLabel({ n, children, htmlFor }: { n: string; children: string; htmlFor?: string }) {
  const Tag = htmlFor ? "label" : "span";
  return (
    <Tag htmlFor={htmlFor} className="label-mono flex items-center gap-2 text-ink-mute">
      <span className="text-ink-dim">{n}</span>
      <span aria-hidden="true" className="h-px w-4 bg-hairline-strong" />
      {children}
    </Tag>
  );
}

function BurnBlock({
  title,
  data,
  metered,
  local,
}: {
  title: string;
  data: { low: number; high: number; plan: string } | null;
  metered: boolean;
  local: boolean;
}) {
  const hi = data?.high ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <span className="label-mono text-ink-mute">{title}</span>
        <span className="label-mono text-ink-mute">{data ? data.plan : metered ? "Metered key" : local ? "Local compute" : "—"}</span>
      </div>
      {data ? (
        <div className={`flex items-baseline gap-1 font-mono text-3xl tracking-tight sm:text-4xl ${zoneText(hi)}`}>
          <Ticker value={data.low} format={fmtPct} />
          <span className="text-ink-mute">–</span>
          <Ticker value={data.high} format={fmtPct} />
          <span className="text-lg text-ink-mute">%</span>
          {hi > 85 ? (
            <span className="label-mono ml-2 self-center border border-breaker px-1.5 py-0.5 text-breaker">
              {hi > 100 ? "Over cap" : "Critical"}
            </span>
          ) : hi > 60 ? (
            <span className="label-mono ml-2 self-center border border-signal px-1.5 py-0.5 text-signal">Warn</span>
          ) : null}
        </div>
      ) : (
        <div className="font-mono text-xl text-ink-dim">{metered ? "No window cap · billed per token" : "Unlimited · runs on your GPU"}</div>
      )}
      <SegMeter low={Math.min(100, data?.low ?? 0)} high={Math.min(100, hi)} label={title} disabled={!data} />
    </div>
  );
}

export function Predictor() {
  const [text, setText] = useState(PRESETS[0].text);
  const [preset, setPreset] = useState<Category | null>("refactor");
  const [scope, setScope] = useState<Scope>("medium");
  const [assets, setAssets] = useState<Set<Asset>>(() => new Set<Asset>(["claudePro", "chatgptPlus"]));
  const [guarded, setGuarded] = useState(false);

  const deferredText = useDeferredValue(text);
  const p = useMemo(
    () => predict({ text: deferredText, preset, scope, assets }),
    [deferredText, preset, scope, assets],
  );

  const toggleAsset = (a: Asset, on: boolean) => {
    setGuarded(false);
    setAssets((prev) => {
      const next = new Set(prev);
      if (on) next.add(a);
      else next.delete(a);
      // Max supersedes Pro for the same vendor
      if (a === "claudeMax" && on) next.delete("claudePro");
      if (a === "claudePro" && on) next.delete("claudeMax");
      return next;
    });
  };

  const guardCmd = `npx sublessai guard --model ${p.model.id} --max-window ${Math.ceil(p.window?.high ?? 100)}% --loop-limit 3`;
  const onGuard = async () => {
    try {
      await navigator.clipboard.writeText(guardCmd);
    } catch {
      /* clipboard can be blocked; the command stays visible on screen */
    }
    setGuarded(true);
  };

  const statusMsg = `Recommended ${p.model.name}. ${
    p.window ? `5-hour burn ${fmtPct(p.window.low)} to ${fmtPct(p.window.high)} percent. Weekly ${fmtPct(p.week!.low)} to ${fmtPct(p.week!.high)} percent.` : ""
  } API equivalent ${fmtUsd(p.apiCost.low)} to ${fmtUsd(p.apiCost.high)}.`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12">
      {/* ─────────── Inputs well ─────────── */}
      <div className="flex flex-col gap-8 border-b border-hairline bg-carbon p-4 sm:p-6 lg:col-span-5 lg:border-r lg:border-b-0 lg:p-8">
        <div className="flex flex-col gap-3">
          <StepLabel n="01" htmlFor="task">Task description</StepLabel>
          <div className="border border-hairline-strong bg-graphite focus-within:border-ink">
            <textarea
              id="task"
              rows={4}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPreset(null);
                setGuarded(false);
              }}
              placeholder="Describe what you are about to ask the agent to do…"
              className="block w-full resize-none bg-transparent px-3 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-mute focus:outline-none"
            />
            <div className="flex items-center justify-between border-t border-hairline px-3 py-1.5">
              <span className="label-mono text-ink-mute">
                Detected: <span className="text-ink-dim">{p.category}</span>
              </span>
              <span className="label-mono text-ink-mute tnum">{text.length} chr</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Task presets">
            {PRESETS.map((pr) => {
              const on = preset === pr.id;
              return (
                <button
                  key={pr.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPreset(pr.id);
                    setText(pr.text);
                    setGuarded(false);
                  }}
                  className={`min-h-11 border px-3 py-2 text-left font-mono text-[12px] leading-4 transition-[background-color,border-color,color,transform] duration-100 active:scale-[0.98] ${
                    on
                      ? "border-ink bg-ink text-obsidian"
                      : "border-hairline bg-obsidian text-ink-dim hover:border-hairline-strong hover:text-ink"
                  }`}
                >
                  {pr.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <StepLabel n="02">Scope</StepLabel>
          <Segmented<Scope>
            label="Task scope"
            layoutGroup="scope"
            value={scope}
            onChange={(v) => {
              setScope(v);
              setGuarded(false);
            }}
            options={[
              { value: "small", label: "Small", sub: "1–3 files" },
              { value: "medium", label: "Medium", sub: "5–15 files" },
              { value: "large", label: "Large", sub: "20+ files" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-3">
          <StepLabel n="03">Assets on hand</StepLabel>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {ASSETS.map((a, i) => (
              <div key={a.id} className={i === ASSETS.length - 1 ? "sm:col-span-2 lg:col-span-1 xl:col-span-2" : ""}>
                <Switch
                  label={a.label}
                  hint={a.hint}
                  checked={assets.has(a.id)}
                  onChange={(on) => toggleAsset(a.id, on)}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─────────── Output rack ─────────── */}
      <div className="flex flex-col lg:col-span-7">
        <p role="status" aria-atomic="true" className="sr-only">
          {statusMsg}
        </p>

        {/* Recommendation */}
        <div className="border-b border-hairline p-4 sm:p-6 lg:p-8">
          <div className="flex items-center justify-between gap-4">
            <span className="label-mono text-ink-mute">#1 Recommended model</span>
            <span className="label-mono border border-hairline-strong px-1.5 py-0.5 text-ink-dim">{p.category}</span>
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h3
              key={p.model.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
              transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
              className="display-tight mt-3 text-[2.5rem] text-ink sm:text-6xl"
            >
              {p.model.name}
            </motion.h3>
          </AnimatePresence>
          <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-ink-dim">{p.reasoning}</p>
          <div className="mt-5 flex flex-col gap-1 border-l border-hairline-strong pl-3 sm:flex-row sm:items-baseline sm:gap-3">
            <span className="label-mono shrink-0 text-ink-mute">Cheaper fallback</span>
            <span className="font-mono text-sm text-ink">{p.fallback ? p.fallback.name : "—"}</span>
            <span className="text-sm text-ink-dim">{p.fallbackNote}</span>
          </div>
        </div>

        {/* Meters */}
        <div className="grid gap-8 border-b border-hairline p-4 sm:p-6 lg:p-8">
          <BurnBlock title="5-hour session window" data={p.window} metered={p.meteredOnly || p.noAssets} local={p.localOnly} />
          <BurnBlock title="Weekly cap impact" data={p.week} metered={p.meteredOnly || p.noAssets} local={p.localOnly} />
          <AnimatePresence initial={false}>
            {p.window && p.window.high > 100 ? (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-start gap-2 overflow-hidden border border-breaker bg-breaker-wash px-3 py-2 text-sm text-ink"
              >
                <Warning aria-hidden="true" weight="bold" className="mt-0.5 size-4 shrink-0 text-breaker" />
                <span>
                  <span className="label-mono text-breaker">Cooldown risk · </span>
                  Exceeds one 5-hour window. Split into {p.sessions} sessions
                  {p.fallback ? ` or route subtasks to ${p.fallback.name}` : ""}.
                </span>
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Bottom readouts */}
        <div className="grid grid-cols-1 sm:grid-cols-3">
          <div className="flex flex-col gap-2 border-b border-hairline p-4 sm:border-r sm:border-b-0 sm:p-6">
            <span className="label-mono text-ink-mute">API equivalent cost</span>
            <span className="font-mono text-2xl text-ink">
              <Ticker value={p.apiCost.low} format={fmtUsd} />
              <span className="text-ink-mute">–</span>
              <Ticker value={p.apiCost.high} format={fmtUsd} />
            </span>
            <span className="label-mono text-ink-mute">@ {p.apiCost.model} list price</span>
          </div>
          <div className="flex flex-col gap-2 border-b border-hairline p-4 sm:border-r sm:border-b-0 sm:p-6">
            <span className="label-mono text-ink-mute">Est. tokens</span>
            <span className="font-mono text-2xl text-ink">
              <Ticker value={p.tokens.total} format={fmtTokens} />
            </span>
            <span className="label-mono text-ink-mute tnum">
              {fmtTokens(p.tokens.input)} in · {fmtTokens(p.tokens.output)} out
            </span>
          </div>
          <div className="flex flex-col gap-2 bg-signal-wash p-4 sm:p-6">
            <span className="label-mono text-signal">Loop risk buffer</span>
            <span className="font-mono text-2xl text-signal">
              +<Ticker value={p.loopRisk.pct} />%
            </span>
            <span className="label-mono text-ink-dim tnum">
              if unguarded · +{fmtTokens(p.loopRisk.extraTokens)} tokens
              {p.loopRisk.extraWindow !== null ? (
                <span className="block">+{fmtPct(p.loopRisk.extraWindow)}% of 5H window</span>
              ) : null}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-hairline p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <code className="min-w-0 truncate font-mono text-[12px] text-ink-mute" title={guardCmd}>
            $ {guardCmd}
          </code>
          <button
            type="button"
            onClick={onGuard}
            className={`group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border px-4 font-mono text-[13px] transition-[background-color,color,border-color,transform] duration-100 active:scale-[0.98] ${
              guarded
                ? "border-ink bg-transparent text-ink"
                : "border-ink bg-ink text-obsidian hover:bg-transparent hover:text-ink"
            }`}
          >
            {guarded ? (
              <>
                <Check aria-hidden="true" weight="bold" className="size-4" /> Guard armed · command copied
              </>
            ) : (
              <>
                Guard this session
                <ArrowRight aria-hidden="true" weight="bold" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
