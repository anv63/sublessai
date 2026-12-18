import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { paths } from "./paths.js";

export type UsageEntry = {
  ts: number;
  client: string;
  session: string;
  tool: string;
  inTok: number;
  outTok: number;
};

const PLAN_BUDGETS: Record<string, { label: string; windowTok: number; weekTok: number }> = {
  "claude-pro": { label: "Claude Pro ($20)", windowTok: 1_400_000, weekTok: 11_000_000 },
  "claude-max": { label: "Claude Max ($100)", windowTok: 7_000_000, weekTok: 55_000_000 },
  "chatgpt-plus": { label: "ChatGPT Plus ($20)", windowTok: 1_600_000, weekTok: 12_500_000 },
};

export function recordUsage(entry: UsageEntry) {
  try {
    mkdirSync(paths.home(), { recursive: true });
    appendFileSync(paths.usageLedger(), JSON.stringify(entry) + "\n");
  } catch {
    // never disrupt hooks or proxy
  }
}

export function resetLedger() {
  if (existsSync(paths.usageLedger())) unlinkSync(paths.usageLedger());
}

export function readUsageEntries(sinceMs = 0): UsageEntry[] {
  try {
    const raw = readFileSync(paths.usageLedger(), "utf8").trim();
    if (!raw) return [];
    const out: UsageEntry[] = [];
    for (const line of raw.split("\n")) {
      if (!line) continue;
      try {
        const e = JSON.parse(line) as UsageEntry;
        if (typeof e.ts === "number" && e.ts >= sinceMs) out.push(e);
      } catch {
        // skip corrupt lines
      }
    }
    return out;
  } catch {
    return [];
  }
}

export type PlanSummary = {
  planKey: string;
  label: string;
  windowTokens: number;
  weekTokens: number;
  windowPct: number;
  weekPct: number;
  calls5h: number;
  calls7d: number;
  alert: "ok" | "warn" | "critical";
};

export function summarizeLedger(claudePlan: "claude-pro" | "claude-max" = "claude-pro", now = Date.now()): PlanSummary[] {
  const fiveHoursAgo = now - 5 * 3600 * 1000;
  const weekAgo = now - 7 * 24 * 3600 * 1000;
  const entries = readUsageEntries(weekAgo);

  const buckets: [string, (c: string) => boolean][] = [
    [claudePlan, (c) => c === "claude" || c === "anthropic"],
    ["chatgpt-plus", (c) => c === "codex" || c === "openai"],
  ];

  return buckets.map(([planKey, match]) => {
    const budget = PLAN_BUDGETS[planKey];
    const weekItems = entries.filter((e) => match(e.client));
    const winItems = weekItems.filter((e) => e.ts >= fiveHoursAgo);
    const weekTokens = weekItems.reduce((s, e) => s + e.inTok + e.outTok, 0);
    const windowTokens = winItems.reduce((s, e) => s + e.inTok + e.outTok, 0);
    const windowPct = (windowTokens / budget.windowTok) * 100;
    const weekPct = (weekTokens / budget.weekTok) * 100;
    const peak = Math.max(windowPct, weekPct);
    const alert: "ok" | "warn" | "critical" = peak >= 85 ? "critical" : peak >= 60 ? "warn" : "ok";
    return {
      planKey,
      label: budget.label,
      windowTokens,
      weekTokens,
      windowPct,
      weekPct,
      calls5h: winItems.length,
      calls7d: weekItems.length,
      alert,
    };
  });
}
