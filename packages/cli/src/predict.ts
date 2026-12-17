/* ────────────────────────────────────────────────────────────────
   Pre-Flight Model Advisor & Quota Burn Predictor — client-side model.

   Everything here is a deterministic heuristic that runs in the browser.
   Plan capacities are indicative calibration constants (providers do not
   publish exact token budgets and change them often); they are expressed
   as "Sonnet-equivalent" tokens so different model weights compare fairly.
   ──────────────────────────────────────────────────────────────── */

export type Category = "refactor" | "bugfix" | "longctx" | "reasoning" | "general";
export type Scope = "small" | "medium" | "large";
export type Asset = "claudePro" | "claudeMax" | "chatgptPlus" | "api" | "openWeight";

export const PRESETS: { id: Category; label: string; text: string }[] = [
  {
    id: "refactor",
    label: "Multi-File Refactor",
    text: "Refactor the auth module from callbacks to async/await across services, update imports and fix the tests.",
  },
  {
    id: "bugfix",
    label: "Single-File Bug Fix",
    text: "Fix the off-by-one error in pagination.ts that drops the last item on every page.",
  },
  {
    id: "longctx",
    label: "Long-Context PDF Extraction",
    text: "Extract every table and payment term from a 180-page vendor contract PDF into structured JSON.",
  },
  {
    id: "reasoning",
    label: "Hard Math / Architecture",
    text: "Design a sharded event-sourcing architecture with exactly-once delivery and prove the ordering guarantees.",
  },
];

export const ASSETS: { id: Asset; label: string; hint: string }[] = [
  { id: "claudePro", label: "Claude Pro", hint: "$20/mo · Claude Code" },
  { id: "claudeMax", label: "Claude Max", hint: "$100/mo · 5× Pro" },
  { id: "chatgptPlus", label: "ChatGPT Plus", hint: "$20/mo · Codex CLI" },
  { id: "api", label: "API Pay-As-You-Go", hint: "Metered keys" },
  { id: "openWeight", label: "Free / Open-Weight Only", hint: "Local GPU / Ollama" },
];

type ModelId = "opus" | "sonnet" | "haiku" | "codex" | "codexMini" | "qwen";

type Model = {
  id: ModelId;
  name: string;
  vendor: "anthropic" | "openai" | "local";
  /** USD per 1M tokens (input, output) — public list prices, indicative. */
  price: [number, number];
  /** quota weight relative to a Sonnet-class token */
  weight: number;
  ctx: number; // k tokens
};

const MODELS: Record<ModelId, Model> = {
  opus: { id: "opus", name: "Claude Opus", vendor: "anthropic", price: [5, 25], weight: 1.67, ctx: 200 },
  sonnet: { id: "sonnet", name: "Claude Sonnet", vendor: "anthropic", price: [3, 15], weight: 1, ctx: 1000 },
  haiku: { id: "haiku", name: "Claude Haiku", vendor: "anthropic", price: [1, 5], weight: 0.33, ctx: 200 },
  codex: { id: "codex", name: "GPT-5 Codex", vendor: "openai", price: [1.25, 10], weight: 1, ctx: 400 },
  codexMini: { id: "codexMini", name: "GPT-5 mini", vendor: "openai", price: [0.25, 2], weight: 0.25, ctx: 400 },
  qwen: { id: "qwen", name: "Qwen3-Coder (local)", vendor: "local", price: [0, 0], weight: 0, ctx: 256 },
};

/** fitness 0–10 per task category */
const FIT: Record<ModelId, Record<Category, number>> = {
  opus: { refactor: 9.6, bugfix: 9.0, longctx: 8.2, reasoning: 9.8, general: 8.8 },
  sonnet: { refactor: 9.2, bugfix: 8.8, longctx: 9.0, reasoning: 8.6, general: 8.5 },
  haiku: { refactor: 5.8, bugfix: 7.6, longctx: 6.8, reasoning: 5.4, general: 7.4 },
  codex: { refactor: 9.1, bugfix: 8.9, longctx: 7.6, reasoning: 9.2, general: 8.4 },
  codexMini: { refactor: 6.2, bugfix: 7.7, longctx: 6.4, reasoning: 6.8, general: 7.6 },
  qwen: { refactor: 6.6, bugfix: 7.0, longctx: 5.2, reasoning: 6.0, general: 6.6 },
};

/** Indicative plan capacity, Sonnet-equivalent tokens. */
const PLAN: Record<"claudePro" | "claudeMax" | "chatgptPlus", { window: number; week: number; label: string }> = {
  claudePro: { window: 1_400_000, week: 11_000_000, label: "Claude Pro" },
  claudeMax: { window: 7_000_000, week: 55_000_000, label: "Claude Max" },
  chatgptPlus: { window: 1_600_000, week: 12_500_000, label: "ChatGPT Plus" },
};

const BASE_TOKENS: Record<Category, number> = {
  bugfix: 70_000,
  refactor: 210_000,
  longctx: 340_000,
  reasoning: 150_000,
  general: 95_000,
};
const OUT_RATIO: Record<Category, number> = {
  bugfix: 0.1,
  refactor: 0.14,
  longctx: 0.06,
  reasoning: 0.28,
  general: 0.12,
};
const SCOPE_MULT: Record<Scope, number> = { small: 1, medium: 2.7, large: 5.8 };
const SCOPE_SPREAD: Record<Scope, [number, number]> = {
  small: [0.8, 1.22],
  medium: [0.72, 1.34],
  large: [0.64, 1.48],
};

const KEYWORDS: [Category, RegExp][] = [
  ["longctx", /\b(pdf|contract|document|transcript|extract|summari[sz]e|pages?|long[- ]context|corpus|logs?)\b/i],
  ["reasoning", /\b(math|proof|prove|architect|architecture|design|algorithm|theorem|optimi[sz]e|distributed|concurren)/i],
  ["refactor", /\b(refactor|migrate|migration|rename|across|restructure|monorepo|upgrade|codemod|rewrite)\b/i],
  ["bugfix", /\b(bug|fix|error|crash|off-by-one|failing|regression|exception|broken|typo)\b/i],
];

export function classify(text: string, preset: Category | null): Category {
  if (preset) return preset;
  for (const [cat, re] of KEYWORDS) if (re.test(text)) return cat;
  return "general";
}

export type Prediction = {
  category: Category;
  model: Model;
  fallback: Model | null;
  reasoning: string;
  fallbackNote: string;
  tokens: { input: number; output: number; total: number };
  window: { low: number; high: number; plan: string } | null;
  week: { low: number; high: number; plan: string } | null;
  apiCost: { low: number; high: number; model: string };
  loopRisk: { pct: number; extraTokens: number; extraWindow: number | null };
  meteredOnly: boolean;
  localOnly: boolean;
  noAssets: boolean;
  sessions: number;
};

const CAT_LABEL: Record<Category, string> = {
  refactor: "multi-file refactor",
  bugfix: "targeted bug fix",
  longctx: "long-context extraction",
  reasoning: "deep reasoning / architecture",
  general: "general coding task",
};

function availableModels(assets: Set<Asset>): { model: ModelId; plan: keyof typeof PLAN | "api" | "local" }[] {
  const out: { model: ModelId; plan: keyof typeof PLAN | "api" | "local" }[] = [];
  const claudePlan = assets.has("claudeMax") ? "claudeMax" : assets.has("claudePro") ? "claudePro" : null;
  if (claudePlan) (["opus", "sonnet", "haiku"] as ModelId[]).forEach((m) => out.push({ model: m, plan: claudePlan }));
  if (assets.has("chatgptPlus")) (["codex", "codexMini"] as ModelId[]).forEach((m) => out.push({ model: m, plan: "chatgptPlus" }));
  if (assets.has("api"))
    (["opus", "sonnet", "haiku", "codex", "codexMini"] as ModelId[]).forEach((m) => {
      if (!out.some((o) => o.model === m)) out.push({ model: m, plan: "api" });
    });
  if (assets.has("openWeight")) out.push({ model: "qwen", plan: "local" });
  return out;
}

const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

export function predict(input: {
  text: string;
  preset: Category | null;
  scope: Scope;
  assets: Set<Asset>;
}): Prediction {
  const category = classify(input.text, input.preset);
  const lengthBoost = Math.min(0.35, Math.max(0, (input.text.trim().length - 60) / 600));
  const total = BASE_TOKENS[category] * SCOPE_MULT[input.scope] * (1 + lengthBoost);
  const output = total * OUT_RATIO[category];
  const inputTok = total - output;
  const [lo, hi] = SCOPE_SPREAD[input.scope];

  const pool = availableModels(input.assets);
  const noAssets = pool.length === 0;
  const candidates = noAssets ? [{ model: "sonnet" as ModelId, plan: "api" as const }] : pool;

  // Score: fitness minus a burn/cost penalty. Context overflow is disqualifying.
  const needCtxK = category === "longctx" ? (input.scope === "large" ? 600 : input.scope === "medium" ? 300 : 150) : 0;
  const scored = candidates.map((c) => {
    const m = MODELS[c.model];
    // quality first, but prefer lighter models when the quality gap is small
    let score = FIT[c.model][category] - m.weight * 0.4;
    if (needCtxK > m.ctx) score -= 3.5;
    if (c.plan === "api") {
      const cost = (inputTok / 1e6) * m.price[0] + (output / 1e6) * m.price[1];
      score -= Math.min(2.2, cost / 6);
    } else if (c.plan === "local") {
      score += 0.2; // free + private
    } else {
      const burn = (total * m.weight) / PLAN[c.plan].window;
      score -= Math.max(0, burn - 0.45) * 2.4; // penalise models that would torch the window
    }
    return { ...c, score, m };
  });
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const fb =
    scored
      .filter((s) => s.m.id !== best.m.id && FIT[s.m.id][category] >= FIT[best.m.id][category] - 2.6)
      .sort((a, b) => a.m.weight + a.m.price[0] / 10 - (b.m.weight + b.m.price[0] / 10))[0] ?? null;
  const cheaperFallback = fb && (fb.m.weight < best.m.weight || fb.m.price[0] < best.m.price[0]) ? fb : null;

  const subPlan = best.plan !== "api" && best.plan !== "local" ? PLAN[best.plan] : null;
  const eff = total * best.m.weight;
  const windowPct = subPlan ? (eff / subPlan.window) * 100 : 0;
  const weekPct = subPlan ? (eff / subPlan.week) * 100 : 0;

  // API equivalent for the recommended model (local → priced as Sonnet for reference)
  const priceModel = best.m.vendor === "local" ? MODELS.sonnet : best.m;
  const apiMid = (inputTok / 1e6) * priceModel.price[0] + (output / 1e6) * priceModel.price[1];

  const loopPct = Math.min(
    30,
    15 +
      { small: 0, medium: 6, large: 11 }[input.scope] +
      { refactor: 4, bugfix: 3, longctx: 0, reasoning: 1, general: 1 }[category],
  );
  const extraTokens = total * (loopPct / 100);

  const reasons: Record<Category, string> = {
    refactor: "coherent edits across many files with strong tool-use discipline",
    bugfix: "fast, precise single-file edits where a lighter model rarely loses",
    longctx: "a large context window that holds the whole document without chunking",
    reasoning: "the highest reasoning ceiling for multi-step derivations",
    general: "the best quality-per-quota balance among what you own",
  };
  const planLabel = best.plan === "api" ? "your API key" : best.plan === "local" ? "local hardware" : PLAN[best.plan].label;
  const reasoning = noAssets
    ? `No assets toggled — showing the API reference pick for a ${CAT_LABEL[category]}.`
    : `${CAT_LABEL[category][0].toUpperCase() + CAT_LABEL[category].slice(1)} needs ${reasons[category]}. Billed against ${planLabel}.`;
  const quality = cheaperFallback ? Math.round((FIT[cheaperFallback.m.id][category] / FIT[best.m.id][category]) * 100) : 0;
  const ratio = cheaperFallback ? cheaperFallback.m.weight / Math.max(best.m.weight, 0.01) : 1;
  const fbPlan = cheaperFallback
    ? cheaperFallback.plan === "api"
      ? "your API key"
      : cheaperFallback.plan === "local"
        ? "local hardware"
        : PLAN[cheaperFallback.plan].label
    : "";
  const fallbackNote = !cheaperFallback
    ? "Already the leanest viable option in your stack."
    : cheaperFallback.m.weight === 0
      ? `~${quality}% of the quality at zero quota, on ${fbPlan}.`
      : ratio < 0.95
        ? `~${quality}% of the quality at ${round(ratio, 2)}× the burn.`
        : `~${quality}% of the quality, billed to ${fbPlan} — spreads load across windows.`;

  return {
    category,
    model: best.m,
    fallback: cheaperFallback?.m ?? null,
    reasoning,
    fallbackNote,
    tokens: { input: inputTok, output, total },
    window: subPlan ? { low: windowPct * lo, high: windowPct * hi, plan: subPlan.label } : null,
    week: subPlan ? { low: weekPct * lo, high: weekPct * hi, plan: subPlan.label } : null,
    apiCost: { low: apiMid * lo, high: apiMid * hi, model: priceModel.name },
    loopRisk: {
      pct: loopPct,
      extraTokens,
      extraWindow: subPlan ? ((extraTokens * best.m.weight) / subPlan.window) * 100 : null,
    },
    meteredOnly: best.plan === "api",
    localOnly: best.plan === "local",
    noAssets,
    sessions: subPlan ? Math.max(1, Math.ceil((windowPct * hi) / 100)) : 1,
  };
}

export const fmtTokens = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${Math.round(n / 1000)}k`;
export const fmtUsd = (n: number) => (n < 10 ? `$${n.toFixed(2)}` : `$${n.toFixed(0)}`);
export const fmtPct = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n).toString());
